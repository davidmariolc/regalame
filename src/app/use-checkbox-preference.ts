import { type ChangeEvent, useCallback, useEffect, useState } from "react";

function readPreference(key: string) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const saved = window.localStorage.getItem(key);
    return saved === null ? undefined : saved === "on";
  } catch {
    // El navegador puede bloquear el almacenamiento.
  }
}

export function useCheckboxPreference(key: string, fallback: boolean) {
  const [preference, setPreference] = useState(() => readPreference(key));

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) {
        setPreference(readPreference(key));
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);

  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { checked } = event.currentTarget;
      setPreference(checked);
      try {
        window.localStorage.setItem(key, checked ? "on" : "off");
      } catch {
        // La preferencia sigue activa en esta pestaña si el navegador bloquea el almacenamiento.
      }
    },
    [key]
  );

  return { checked: preference ?? fallback, onChange };
}
