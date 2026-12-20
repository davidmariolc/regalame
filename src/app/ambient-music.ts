const volume = 0.1;
const fadeSeconds = 0.8;
const phraseSeconds = 24;

// La grabación termina con una campanada que se desvanece. Superponemos
// su cola al inicio y continuamos en la misma muestra del primer compás.
function prepareLoop(buffer: AudioBuffer) {
  const phrase = phraseSeconds * buffer.sampleRate;
  const overlap = buffer.length - phrase;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < overlap; i += 1) {
      data[phrase + i] += data[i];
    }
  }
  return overlap / buffer.sampleRate;
}

export function createAmbientMusic(onError: () => void) {
  const context = new AudioContext();
  const controller = new AbortController();
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(context.destination);
  let ready = false;
  let playing = false;
  let pauseTimer: number | undefined;

  function dispose() {
    controller.abort();
    window.clearTimeout(pauseTimer);
    context.close().catch(() => undefined);
  }

  function fail() {
    if (!controller.signal.aborted) {
      dispose();
      onError();
    }
  }

  function fade(target: number) {
    const now = context.currentTime;
    const level = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(target, now + fadeSeconds);
  }

  function setPlaying(next: boolean) {
    playing = next;
    window.clearTimeout(pauseTimer);
    if (playing) {
      // Desbloquear el audio dentro del gesto, antes de esperar al MP3.
      context.resume().catch(fail);
      if (ready) {
        fade(volume);
      }
    } else {
      fade(0);
      pauseTimer = window.setTimeout(() => {
        context.suspend().catch(fail);
      }, fadeSeconds * 1000);
    }
  }

  async function load() {
    const response = await fetch("/sounds/sound.mp3", {
      signal: controller.signal,
    });
    if (!response.ok) {
      fail();
      return;
    }
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    if (controller.signal.aborted) {
      return;
    }
    const source = context.createBufferSource();
    source.loopStart = prepareLoop(buffer);
    source.loopEnd = buffer.duration;
    source.loop = true;
    source.buffer = buffer;
    source.connect(gain);
    source.start();
    ready = true;
    if (playing) {
      fade(volume);
    }
  }

  load().catch(fail);
  return { dispose, setPlaying };
}
