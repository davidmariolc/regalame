"use client";

import { Music } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { createAmbientMusic } from "./ambient-music";

const preferenceKey = "regalame:ambient-music";

function savePreference(enabled: boolean) {
  try {
    localStorage.setItem(preferenceKey, enabled ? "on" : "off");
  } catch {
    // El control también funciona sin almacenamiento persistente.
  }
}

// Lucide no incluye MusicOff en la versión instalada.
function MusicOff() {
  return (
    <Music aria-hidden="true" className="size-5">
      <path d="m2 2 20 20" stroke="#e1efe3" strokeWidth="5" />
      <path d="m2 2 20 20" />
    </Music>
  );
}

export function MusicButton() {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const player = useRef<ReturnType<typeof createAmbientMusic> | null>(null);

  const start = useCallback(() => {
    function fail() {
      player.current = null;
      setEnabled(false);
      setFailed(true);
      savePreference(false);
    }
    try {
      setFailed(false);
      player.current ??= createAmbientMusic(fail);
      player.current.setPlaying(true);
    } catch {
      fail();
    }
  }, []);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(preferenceKey) === "on");
    } catch {
      // Sin preferencia guardada, la música empieza apagada.
    }
    return () => {
      player.current?.dispose();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    function syncVisibility() {
      player.current?.setPlaying(!document.hidden);
    }
    // Tras recargar esperamos una interacción real, incluso si se guardó "on".
    function restore(event: MouseEvent) {
      if (event.isTrusted && !button.current?.contains(event.target as Node)) {
        start();
      }
    }
    const controller = new AbortController();
    const { signal } = controller;
    if (!player.current) {
      document.addEventListener("click", restore, {
        capture: true,
        once: true,
        signal,
      });
    }
    document.addEventListener("visibilitychange", syncVisibility, { signal });
    return () => controller.abort();
  }, [enabled, start]);

  const toggle = useCallback(() => {
    savePreference(!enabled);
    setEnabled(!enabled);
    if (enabled) {
      player.current?.setPlaying(false);
    } else {
      start();
    }
  }, [enabled, start]);

  return (
    <>
      <Button
        aria-label="Música de fondo"
        aria-pressed={enabled}
        className="size-11 rounded-full transition-transform duration-150 ease-out hover:bg-transparent focus-visible:ring-ring motion-safe:active:not-focus-visible:scale-[0.97] motion-safe:hover:-translate-y-0.5"
        onClick={toggle}
        ref={button}
        size="icon"
        title={
          enabled ? "Desactivar música de fondo" : "Activar música de fondo"
        }
        type="button"
        variant="ghost"
      >
        {enabled ? (
          <Music aria-hidden="true" className="size-5" />
        ) : (
          <MusicOff />
        )}
      </Button>
      <span className="sr-only" role="status">
        {!!failed && "No se pudo reproducir la música. Vuelve a intentarlo."}
      </span>
    </>
  );
}
