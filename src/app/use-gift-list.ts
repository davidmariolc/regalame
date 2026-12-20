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

export type SaveProblem = "deleted" | "conflict" | "full";
export type SaveGift = (
  details: GiftDetails,
  original?: Gift
) => Promise<SaveProblem | undefined>;

const giftFields = ["name", "description", "store", "link", "photo"] as const;

function editGift(gifts: Gift[], original: Gift, details: GiftDetails) {
  const current = gifts.find(({ id }) => id === original.id);
  if (!current) {
    return gifts;
  }

  // Compara el borrador y la versión guardada con la que abrió el formulario.
  const edited = { ...current };
  for (const field of giftFields) {
    if (details[field] === original[field]) {
      continue;
    }
    if (
      current[field] !== original[field] &&
      current[field] !== details[field]
    ) {
      return gifts;
    }
    Object.assign(edited, { [field]: details[field] });
  }
  return gifts.map((gift) => (gift === current ? edited : gift));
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

interface PendingChange {
  draftId?: string;
  update: GiftUpdate;
}

interface GiftWrite {
  before: Gift[];
  clearVersion: number;
  conflicts?: Set<string>;
  gifts: Gift[];
  owner?: string;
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
  pending: PendingChange[],
  previousVersion: number,
  update: GiftUpdate
) {
  return new Promise<GiftWrite>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const records = transaction.objectStore(store);
    const saved = records.get(giftKey);
    const owner = records.get(ownerKey);
    const version = records.get(clearVersionKey);
    let result: GiftWrite;
    transaction.onabort = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(result);
    version.onsuccess = () => {
      const clearVersion = version.result ?? 0;
      let before: Gift[] = saved.result ?? [];
      const conflicts = new Set<string>();
      // Una limpieza invalida los cambios pendientes sobre la lista anterior.
      if (clearVersion === previousVersion) {
        for (const change of pending) {
          const next = change.update(before, clearVersion);
          if (change.draftId && next === before) {
            conflicts.add(change.draftId);
          }
          before = next;
        }
      }
      result = {
        before,
        clearVersion,
        conflicts,
        gifts: update(before, clearVersion),
        owner: owner.result ?? "",
      };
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
  const pending = useRef<PendingChange[]>([]);
  const [drafts, setDrafts] = useState<Gift[]>([]);
  const writes = useRef(Promise.resolve());
  const channel = useRef<BroadcastChannel | null>(null);
  const ownerDraft = useRef<{ value: string } | null>(null);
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
      const draft = { value: owner };
      ownerDraft.current = draft;
      setList((current) => current && { ...current, owner });
      if (!database) {
        return;
      }
      try {
        const transaction = database.transaction(store, "readwrite");
        transaction.onabort = () => {
          if (ownerDraft.current === draft) {
            setOwnerFailed(true);
          }
        };
        transaction.oncomplete = () => {
          if (ownerDraft.current === draft) {
            ownerDraft.current = null;
            setOwnerFailed(false);
            channel.current?.postMessage("owner");
          }
        };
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

  const acceptClearVersion = useCallback((next: number) => {
    if (version.current === next) {
      return;
    }
    version.current = next;
    pending.current = [];
    ownerDraft.current = null;
    setDrafts([]);
    setOwnerFailed(false);
    setGiftsFailed(false);
  }, []);

  useEffect(() => {
    if (!database || typeof BroadcastChannel === "undefined") {
      return;
    }
    const updates = new BroadcastChannel("regalame-list");
    channel.current = updates;
    updates.onmessage = () => {
      enqueue(async () => {
        const saved = await readList(database);
        if (channel.current !== updates) {
          return;
        }
        acceptClearVersion(saved.clearVersion);
        if (!pending.current.length) {
          visibleGifts.current = saved.gifts;
        }
        setList({
          gifts: visibleGifts.current,
          owner: ownerDraft.current?.value ?? saved.owner,
        });
      }).catch(() => setGiftsFailed(true));
    };
    return () => {
      updates.close();
      channel.current = null;
    };
  }, [acceptClearVersion, database, enqueue]);

  const changeGifts = useCallback(
    (update: GiftUpdate, draftId?: string) =>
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
            acceptClearVersion(result.clearVersion);
            const { conflicts } = result;
            if (conflicts?.size) {
              // Recuperar la última versión local, incluso tras varias ediciones sin guardar.
              const lost = visibleGifts.current.filter((gift) =>
                conflicts.has(gift.id)
              );
              setDrafts((current) => [...current, ...lost]);
            }
            pending.current = [];
            setGiftsFailed(false);
            channel.current?.postMessage("gifts");
          } catch {
            pending.current.push({ draftId, update });
            setGiftsFailed(true);
          }
        }
        const before = visibleGifts.current;
        result ??= {
          before,
          clearVersion: version.current,
          gifts: update(before, version.current),
        };
        const { gifts } = result;
        visibleGifts.current = gifts;
        const owner = ownerDraft.current?.value ?? result.owner;
        setList(
          (current) => current && { gifts, owner: owner ?? current.owner }
        );
        return result;
      }),
    [acceptClearVersion, database, enqueue]
  );

  const saveGift = useCallback<SaveGift>(
    async (details, original) => {
      if (original) {
        const { before, gifts } = await changeGifts(
          (current) => editGift(current, original, details),
          original.id
        );
        if (gifts === before) {
          return before.some(({ id }) => id === original.id)
            ? "conflict"
            : "deleted";
        }
        return;
      }
      const added = {
        ...details,
        id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
      };
      const { before, gifts } = await changeGifts(
        (current) =>
          current.length < giftLimit ? [...current, added] : current,
        added.id
      );
      return before === gifts ? "full" : undefined;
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
          acceptClearVersion(await clearSavedList(connection));
        } finally {
          if (!database) {
            connection.close();
          }
        }
        visibleGifts.current = [];
        setList(emptyList);
        channel.current?.postMessage("clear");
      }),
    [acceptClearVersion, database, enqueue]
  );

  const dismissDraft = useCallback((draft: Gift) => {
    setDrafts((current) => current.filter((item) => item !== draft));
  }, []);

  return {
    clearList,
    dismissDraft,
    draft: drafts[0],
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
