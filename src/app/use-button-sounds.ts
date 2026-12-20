import { useEffect } from "react";
import { loadButtonAudio } from "./button-audio";
import { useCheckboxPreference } from "./use-checkbox-preference";
import { useReducedMotion } from "./use-reduced-motion";

const preferenceKey = "regalame:button-sounds";
const cooldownMs = 100;

function enabledButton(target: EventTarget | null) {
  return target instanceof Element
    ? target.closest("button:enabled:not([aria-disabled='true'])")
    : null;
}

function listenForPresses(signal: AbortSignal, press: () => () => void) {
  let active:
    | { button: Element; pointerId: number; release: () => void }
    | undefined;
  let nextPress = 0;

  function cancel() {
    active = undefined;
  }

  function onDown(event: PointerEvent) {
    // Motion simula un puntero sin tipo al pulsar Enter.
    if (
      !(event.pointerType && event.isPrimary) ||
      event.button !== 0 ||
      event.ctrlKey
    ) {
      return;
    }
    const button = enabledButton(event.target);
    if (!button || performance.now() < nextPress) {
      return;
    }
    active = { button, pointerId: event.pointerId, release: press() };
    nextPress = performance.now() + cooldownMs;
  }

  function onUp(event: PointerEvent) {
    if (active?.pointerId !== event.pointerId) {
      return;
    }
    const { button, release } = active;
    cancel();
    if (event.type === "pointerup" && enabledButton(event.target) === button) {
      nextPress = performance.now() + cooldownMs;
      release();
    }
  }

  // Los diálogos de Radix viven fuera del árbol DOM de la carta.
  const options = { capture: true, signal };
  document.addEventListener("pointerdown", onDown, options);
  document.addEventListener("pointerup", onUp, options);
  document.addEventListener("pointercancel", onUp, options);
  document.addEventListener("visibilitychange", cancel, options);
  window.addEventListener("blur", cancel, { signal });
}

export function useButtonSounds() {
  const reducedMotion = useReducedMotion();
  const { checked: enabled, onChange: changeSound } = useCheckboxPreference(
    preferenceKey,
    !reducedMotion
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();
    loadButtonAudio(controller.signal)
      .then((press) => {
        if (press) {
          listenForPresses(controller.signal, press);
        }
      })
      .catch(() => controller.abort());
    return () => controller.abort();
  }, [enabled]);

  return { changeSound, enabled };
}
