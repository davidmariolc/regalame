import { useCallback, useEffect, useRef, useState } from "react";

export const giftLimit = 30;

export interface GiftDetails {
  description: string;
  link: string;
  name: string;
  store: string;
}

export interface Gift extends GiftDetails {
  id: string;
}

export interface RemovedGift {
  gift: Gift;
  index: number;
}

interface List {
  gifts: Gift[];
  owner: string;
}

type GiftUpdate = (gifts: Gift[]) => Gift[];

interface GiftWrite {
  before: Gift[];
  gifts: Gift[];
}

const emptyList: List = { gifts: [], owner: "" };
const store = "lists";
const giftKey = "gifts";
const ownerKey = "owner";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("regalame", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readList(db: IDBDatabase) {
  return new Promise<List>((resolve, reject) => {
    const transaction = db.transaction(store);
    const records = transaction.objectStore(store);
    const gifts = records.get(giftKey);
    const owner = records.get(ownerKey);
    transaction.oncomplete = () =>
      resolve({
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
  update: GiftUpdate
) {
  return new Promise<GiftWrite>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const records = transaction.objectStore(store);
    const request = records.get(giftKey);
    let result: GiftWrite;
    transaction.onabort = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(result);
    request.onsuccess = () => {
      const before = pending.reduce<Gift[]>(
        (gifts, change) => change(gifts),
        request.result ?? []
      );
      result = { before, gifts: update(before) };
      records.put(result.gifts, giftKey);
    };
  });
}

function clearSavedList(db: IDBDatabase) {
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    const records = transaction.objectStore(store);
    records.delete(giftKey);
    records.delete(ownerKey);
  });
}

export function useGiftList() {
  const [database, setDatabase] = useState<IDBDatabase>();
  const [ownerFailed, setOwnerFailed] = useState(false);
  const [giftsFailed, setGiftsFailed] = useState(false);
  const [list, setList] = useState<List | null>(null);
  const visibleGifts = useRef<Gift[]>([]);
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
      const saved = await readList(connection);
      if (!disposed) {
        visibleGifts.current = saved.gifts;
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
            result = await writeGifts(database, pending.current, update);
            pending.current = [];
            setGiftsFailed(false);
          } catch {
            pending.current.push(update);
            setGiftsFailed(true);
          }
        }
        const before = visibleGifts.current;
        result ??= { before, gifts: update(before) };
        const { gifts } = result;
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
    (id: string, direction: -1 | 1) =>
      changeGifts((gifts) => {
        const index = gifts.findIndex((gift) => gift.id === id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= gifts.length) {
          return gifts;
        }
        const ordered = [...gifts];
        ordered.splice(index, 1);
        ordered.splice(target, 0, gifts[index]);
        return ordered;
      }),
    [changeGifts]
  );

  const removeGift = useCallback(
    async (id: string): Promise<RemovedGift | undefined> => {
      const { before } = await changeGifts((gifts) =>
        gifts.filter((gift) => gift.id !== id)
      );
      const index = before.findIndex((gift) => gift.id === id);
      if (index >= 0) {
        return { gift: before[index], index };
      }
      return undefined;
    },
    [changeGifts]
  );

  const restoreGift = useCallback(
    async ({ gift, index }: RemovedGift) => {
      const { gifts } = await changeGifts((current) => {
        if (
          current.length >= giftLimit ||
          current.some(({ id }) => id === gift.id)
        ) {
          return current;
        }
        const restored = [...current];
        restored.splice(index, 0, gift);
        return restored;
      });
      return gifts.some(({ id }) => id === gift.id);
    },
    [changeGifts]
  );

  const clearList = useCallback(
    () =>
      enqueue(async () => {
        if (database) {
          await clearSavedList(database);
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
