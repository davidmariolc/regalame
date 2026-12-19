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

function keepSuggestions(
  { name, store, photo }: ImportedGift,
  message = ""
): ImportedGift {
  if (name || store || photo) {
    return {
      message: `${message || "Cambiaste el enlace."} Revisa que los datos anteriores correspondan al regalo.`,
      name,
      photo,
      store,
    };
  }
  return {
    message: message
      ? `${message} Puedes completar el regalo manualmente.`
      : "",
  };
}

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
    setImported(keepSuggestions);
  }, [stopImport]);

  const startImport = useCallback(
    async (link: string) => {
      stopImport();
      const controller = new AbortController();
      const { signal } = controller;
      active.current = controller;
      const timer = window.setTimeout(() => controller.abort(), importTimeout);
      setImported((previous) => ({
        ...previous,
        message: "Leyendo los datos de la tienda…",
        pending: true,
        photoUnavailable: false,
      }));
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
        setImported((previous) =>
          name || store
            ? {
                ...details,
                message: "Revisa los datos y completa lo que falte.",
              }
            : keepSuggestions(previous, "No encontramos datos del regalo.")
        );
      } catch {
        if (active.current === controller) {
          setImported((previous) =>
            keepSuggestions(previous, "No pudimos leer esta tienda.")
          );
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
