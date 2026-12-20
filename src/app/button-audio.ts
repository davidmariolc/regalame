import { resolveSoundUrl, SPRITE_DATA } from "button-sounds";

const sound = "uhk-soft";
const samples = SPRITE_DATA[sound];
const presses = Object.keys(samples).filter((key) => key.startsWith("down"));

export async function loadButtonAudio(signal: AbortSignal) {
  const response = await fetch(resolveSoundUrl(sound, "/sounds"), { signal });
  if (!(response.ok && window.AudioContext)) {
    return;
  }

  // El reproductor de button-sounds encola los clics durante la carga.
  // Decodificamos primero para que un gesto nunca se reproduzca a destiempo.
  const bytes = await response.arrayBuffer();
  signal.throwIfAborted();
  const context = new AudioContext();
  signal.addEventListener("abort", () => context.close(), { once: true });
  const buffer = await context.decodeAudioData(bytes);

  async function play(key: string, volume: number) {
    if (context.state === "suspended") {
      const start = performance.now();
      await context.resume();
      if (performance.now() - start > 80) {
        return;
      }
    }
    if (signal.aborted || context.state !== "running" || document.hidden) {
      return;
    }
    const [offset, duration] = samples[key];
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    source.start(0, offset / 1000, duration / 1000);
  }

  return () => {
    const down = presses[Math.floor(Math.random() * presses.length)];
    play(down, 0.24).catch(() => undefined);
    return () => play(down.replace("down", "up"), 0.18).catch(() => undefined);
  };
}
