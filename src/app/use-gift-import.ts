import { useCallback, useEffect, useRef, useState } from "react";
import { readGiftMetadata, readGiftPhoto } from "./gift-import";

interface ImportedGift {
  message: string;
  name?: string;
  photo?: string;
  photoUnavailable?: boolean;
  store?: string;
}

const emptyImport = { message: "" };

export function useGiftImport(initialLink: string) {
  const active = useRef<AbortController>(null);
  const [imported, setImported] = useState<ImportedGift>(emptyImport);
  const cancelImport = useCallback(() => {
    active.current?.abort();
    setImported(emptyImport);
  }, []);

  const startImport = useCallback(async (link: string) => {
    active.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setImported({ message: "Leyendo los datos de la tienda…" });
    try {
      const { name, photoUrl, store } = await readGiftMetadata(link, signal);
      signal.throwIfAborted();
      const details = { name, store };
      if (photoUrl) {
        setImported({
          ...details,
          message: "Preparando la foto de la tienda…",
        });
        try {
          const photo = await readGiftPhoto(photoUrl, signal);
          setImported({
            ...details,
            message: "Revisa los datos y completa lo que falte.",
            photo,
          });
        } catch {
          if (!signal.aborted) {
            setImported({
              ...details,
              message: "Revisa los datos y completa lo que falte.",
              photoUnavailable: true,
            });
          }
        }
        return;
      }
      setImported({
        ...details,
        message:
          name || store
            ? "Revisa los datos y completa lo que falte."
            : "No encontramos datos del regalo. Puedes completarlo manualmente.",
      });
    } catch {
      if (!signal.aborted) {
        setImported({
          message:
            "No pudimos leer esta tienda. Puedes completar el regalo manualmente.",
        });
      }
    }
  }, []);

  useEffect(() => {
    if (initialLink) {
      startImport(initialLink);
    }
    return () => active.current?.abort();
  }, [initialLink, startImport]);

  return { cancelImport, imported, startImport };
}
