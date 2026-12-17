import { useCallback, useEffect, useRef, useState } from "react";
import { readGiftMetadata, readGiftPhoto } from "./gift-import";

interface ImportedGift {
  message: string;
  name?: string;
  pending?: boolean;
  photo?: string;
  photoUnavailable?: boolean;
  store?: string;
}

const emptyImport = { message: "" };
const importTimeout = 10_000;

export function useGiftImport(initialLink: string) {
  const active = useRef<AbortController>(null);
  const [imported, setImported] = useState<ImportedGift>(emptyImport);
  const stopImport = useCallback(() => {
    const controller = active.current;
    active.current = null;
    controller?.abort();
  }, []);

  const cancelImport = useCallback(() => {
    stopImport();
    setImported(emptyImport);
  }, [stopImport]);

  const startImport = useCallback(
    async (link: string) => {
      stopImport();
      const controller = new AbortController();
      const { signal } = controller;
      active.current = controller;
      const timer = window.setTimeout(() => controller.abort(), importTimeout);
      setImported({
        message: "Leyendo los datos de la tienda…",
        pending: true,
      });
      try {
        const { name, photoUrl, store } = await readGiftMetadata(link, signal);
        signal.throwIfAborted();
        const details = { name, store };
        if (photoUrl) {
          setImported({
            ...details,
            message: "Preparando la foto de la tienda…",
            pending: true,
          });
          try {
            const photo = await readGiftPhoto(photoUrl, signal);
            setImported({
              ...details,
              message: "Revisa los datos y completa lo que falte.",
              photo,
            });
          } catch {
            if (active.current === controller) {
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
        if (active.current === controller) {
          setImported({
            message:
              "No pudimos leer esta tienda. Puedes completar el regalo manualmente.",
          });
        }
      } finally {
        window.clearTimeout(timer);
        if (active.current === controller) {
          active.current = null;
        }
      }
    },
    [stopImport]
  );

  useEffect(() => {
    if (initialLink) {
      startImport(initialLink);
    }
    return stopImport;
  }, [initialLink, startImport, stopImport]);

  return { cancelImport, imported, startImport };
}
