import { useCallback, useEffect, useState } from "react";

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

interface List {
  gifts: Gift[];
  owner: string;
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

function upsertGift(gifts: Gift[], gift: Gift) {
  if (gifts.some(({ id }) => id === gift.id)) {
    return gifts.map((current) => (current.id === gift.id ? gift : current));
  }
  return gifts.length < giftLimit ? [...gifts, gift] : gifts;
}

// La lectura y la escritura comparten transacción para conservar los cambios de otras pestañas.
function writeGifts(db: IDBDatabase, changes: Gift[]) {
  return new Promise<Gift[]>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const records = transaction.objectStore(store);
    const request = records.get(giftKey);
    let gifts: Gift[];
    transaction.onabort = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(gifts);
    request.onsuccess = () => {
      gifts = changes.reduce(upsertGift, request.result ?? []);
      records.put(gifts, giftKey);
    };
  });
}

export function useGiftList() {
  const [database, setDatabase] = useState<IDBDatabase>();
  const [ownerFailed, setOwnerFailed] = useState(false);
  const [pending, setPending] = useState<Gift[]>([]);
  const [list, setList] = useState<List | null>(null);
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

  const saveGift = useCallback(
    async (details: GiftDetails, id?: string) => {
      const gift = {
        ...details,
        id: id ?? crypto.getRandomValues(new Uint32Array(4)).join("-"),
      };
      const changes = upsertGift(pending, gift);
      if (database) {
        try {
          const gifts = await writeGifts(database, changes);
          setPending([]);
          setList((current) => current && { ...current, gifts });
          return;
        } catch {
          setPending(changes);
        }
      }
      setList(
        (current) =>
          current && { ...current, gifts: upsertGift(current.gifts, gift) }
      );
    },
    [database, pending]
  );

  return {
    failed: (!!list && !database) || ownerFailed || pending.length > 0,
    list: list ?? emptyList,
    loading: !list,
    saveGift,
    saveOwner,
  };
}
