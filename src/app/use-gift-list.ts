import { useCallback, useEffect, useRef, useState } from "react";

export const giftLimit = 30;

export interface GiftDetails {
  description: string;
  link: string;
  name: string;
  photo?: string;
  store: string;
}

export interface Gift extends GiftDetails {
  id: string;
}

export interface RemovedGift {
  clearVersion: number;
  gift: Gift;
  index: number;
}

interface List {
  gifts: Gift[];
  owner: string;
}

type GiftUpdate = (gifts: Gift[], clearVersion: number) => Gift[];

interface GiftWrite {
  before: Gift[];
  clearVersion: number;
  gifts: Gift[];
}

const emptyList: List = { gifts: [], owner: "" };
const store = "lists";
const giftKey = "gifts";
const ownerKey = "owner";
const clearVersionKey = "clearVersion";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("regalame", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readList(db: IDBDatabase) {
  return new Promise<List & { clearVersion: number }>((resolve, reject) => {
    const transaction = db.transaction(store);
    const records = transaction.objectStore(store);
    const gifts = records.get(giftKey);
    const owner = records.get(ownerKey);
    const version = records.get(clearVersionKey);
    transaction.oncomplete = () =>
      resolve({
        clearVersion: version.result ?? 0,
        gifts: gifts.result ?? [],
        owner: owner.result ?? "",
      });
    transaction.onabort = () => reject(transaction.error);
  });
}

// La lectura y la escritura comparten transacción para conservar los cambios de otras pestañas.
function writeGifts(
  db: IDBDatabase,
  pending: GiftUpdate[],
  previousVersion: number,
  update: GiftUpdate
) {
  return new Promise<GiftWrite>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const records = transaction.objectStore(store);
    const saved = records.get(giftKey);
    const version = records.get(clearVersionKey);
    let result: GiftWrite;
    transaction.onabort = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(result);
    version.onsuccess = () => {
      const clearVersion = version.result ?? 0;
      let before: Gift[] = saved.result ?? [];
      // Una limpieza invalida los cambios pendientes sobre la lista anterior.
      if (clearVersion === previousVersion) {
        before = pending.reduce(
          (gifts, change) => change(gifts, clearVersion),
          before
        );
      }
      result = { before, clearVersion, gifts: update(before, clearVersion) };
      records.put(result.gifts, giftKey);
    };
  });
}

function clearSavedList(db: IDBDatabase) {
  return new Promise<number>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const records = transaction.objectStore(store);
    const version = records.get(clearVersionKey);
    let nextVersion: number;
    transaction.oncomplete = () => resolve(nextVersion);
    transaction.onabort = () => reject(transaction.error);
    version.onsuccess = () => {
      nextVersion = (version.result ?? 0) + 1;
      records.delete(giftKey);
      records.delete(ownerKey);
      records.put(nextVersion, clearVersionKey);
    };
  });
}

export function useGiftList() {
  const [database, setDatabase] = useState<IDBDatabase>();
  const [ownerFailed, setOwnerFailed] = useState(false);
  const [giftsFailed, setGiftsFailed] = useState(false);
  const [list, setList] = useState<List | null>(null);
  const visibleGifts = useRef<Gift[]>([]);
  const version = useRef(0);
  const pending = useRef<GiftUpdate[]>([]);
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let disposed = false;
    let connection: IDBDatabase | undefined;
    async function load() {
      connection = await openDatabase();
      if (disposed) {
        connection.close();
        return;
      }
      const { clearVersion, ...saved } = await readList(connection);
      if (!disposed) {
        visibleGifts.current = saved.gifts;
        version.current = clearVersion;
        setList(saved);
        setDatabase(connection);
      }
    }
    load().catch(() => {
      if (!disposed) {
        setList(emptyList);
      }
    });
    return () => {
      disposed = true;
      connection?.close();
    };
  }, []);

  const saveOwner = useCallback(
    (owner: string) => {
      setList((current) => current && { ...current, owner });
      if (!database) {
        return;
      }
      try {
        const transaction = database.transaction(store, "readwrite");
        transaction.onabort = () => setOwnerFailed(true);
        transaction.oncomplete = () => setOwnerFailed(false);
        transaction.objectStore(store).put(owner, ownerKey);
        transaction.commit();
      } catch {
        setOwnerFailed(true);
      }
    },
    [database]
  );

  const enqueue = useCallback(<Result>(change: () => Promise<Result>) => {
    const write = writes.current.then(change);
    writes.current = write.then(
      () => undefined,
      () => undefined
    );
    return write;
  }, []);

  const changeGifts = useCallback(
    (update: GiftUpdate) =>
      enqueue(async () => {
        let result: GiftWrite | undefined;
        if (database) {
          try {
            result = await writeGifts(
              database,
              pending.current,
              version.current,
              update
            );
            pending.current = [];
            setGiftsFailed(false);
          } catch {
            pending.current.push(update);
            setGiftsFailed(true);
          }
        }
        const before = visibleGifts.current;
        result ??= {
          before,
          clearVersion: version.current,
          gifts: update(before, version.current),
        };
        const { clearVersion, gifts } = result;
        version.current = clearVersion;
        visibleGifts.current = gifts;
        setList((current) => current && { ...current, gifts });
        return result;
      }),
    [database, enqueue]
  );

  const saveGift = useCallback(
    async (details: GiftDetails, id?: string) => {
      if (id) {
        await changeGifts((gifts) =>
          gifts.map((gift) => (gift.id === id ? { ...gift, ...details } : gift))
        );
        return;
      }
      const added = {
        ...details,
        id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
      };
      await changeGifts((gifts) =>
        gifts.length < giftLimit ? [...gifts, added] : gifts
      );
    },
    [changeGifts]
  );

  const moveGift = useCallback(
    async (
      id: string,
      direction: -1 | 1
    ): Promise<{ position: number; total: number } | undefined> => {
      const { before, gifts } = await changeGifts((current) => {
        const index = current.findIndex((gift) => gift.id === id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= current.length) {
          return current;
        }
        const ordered = [...current];
        ordered.splice(index, 1);
        ordered.splice(target, 0, current[index]);
        return ordered;
      });
      const position = gifts.findIndex((gift) => gift.id === id);
      if (
        position >= 0 &&
        position !== before.findIndex((gift) => gift.id === id)
      ) {
        return { position: position + 1, total: gifts.length };
      }
    },
    [changeGifts]
  );

  const removeGift = useCallback(
    async (id: string): Promise<RemovedGift | undefined> => {
      const { before, clearVersion } = await changeGifts((gifts) =>
        gifts.filter((gift) => gift.id !== id)
      );
      const index = before.findIndex((gift) => gift.id === id);
      if (index >= 0) {
        return { clearVersion, gift: before[index], index };
      }
      return undefined;
    },
    [changeGifts]
  );

  const restoreGift = useCallback(
    async ({ clearVersion, gift, index }: RemovedGift) => {
      const result = await changeGifts((current, currentVersion) => {
        if (
          currentVersion !== clearVersion ||
          current.length >= giftLimit ||
          current.some(({ id }) => id === gift.id)
        ) {
          return current;
        }
        const restored = [...current];
        restored.splice(index, 0, gift);
        return restored;
      });
      if (result.clearVersion !== clearVersion) {
        return "cleared";
      }
      return result.gifts.some(({ id }) => id === gift.id)
        ? "restored"
        : "full";
    },
    [changeGifts]
  );

  const clearList = useCallback(
    () =>
      enqueue(async () => {
        const connection = database ?? (await openDatabase());
        try {
          version.current = await clearSavedList(connection);
        } finally {
          if (!database) {
            connection.close();
          }
        }
        pending.current = [];
        visibleGifts.current = [];
        setGiftsFailed(false);
        setOwnerFailed(false);
        setList(emptyList);
      }),
    [database, enqueue]
  );

  return {
    clearList,
    failed: (!!list && !database) || ownerFailed || giftsFailed,
    list: list ?? emptyList,
    loading: !list,
    moveGift,
    removeGift,
    restoreGift,
    saveGift,
    saveOwner,
  };
}
