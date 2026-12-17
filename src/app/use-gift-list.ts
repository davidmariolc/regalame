import { useCallback, useEffect, useState } from "react";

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
const key = "current";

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
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result ?? emptyList);
    request.onerror = () => reject(request.error);
  });
}

export function useGiftList() {
  const [database, setDatabase] = useState<IDBDatabase>();
  const [failed, setFailed] = useState(false);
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
        setFailed(true);
      }
    });
    return () => {
      disposed = true;
      connection?.close();
    };
  }, []);

  const save = useCallback(
    (next: List) => {
      setList(next);
      if (!database) {
        return;
      }
      try {
        const transaction = database.transaction(store, "readwrite");
        transaction.objectStore(store).put(next, key);
        transaction.oncomplete = () => setFailed(false);
        transaction.onabort = () => setFailed(true);
        // Inicia la confirmación sin esperar al siguiente turno del navegador.
        transaction.commit();
      } catch {
        setFailed(true);
      }
    },
    [database]
  );

  return { failed, list: list ?? emptyList, loading: !list, save };
}
