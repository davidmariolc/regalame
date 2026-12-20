import { useEffect, useRef } from "react";
import Snowflake, {
  type SnowflakeProps,
} from "react-snowfall/lib/Snowflake.js";

const frameTime = 1000 / 60;

type LayerOptions = Pick<
  SnowflakeProps,
  "radius" | "speed" | "opacity" | "wind"
> & {
  share: number;
  core: number;
};

// El degradado se dibuja una sola vez, sin aplicar filtros por fotograma.
function createFlakeImage(core: number) {
  const flake = document.createElement("canvas");
  flake.width = 32;
  flake.height = 32;
  const context = flake.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "white");
    gradient.addColorStop(core, "white");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
  }
  return flake;
}

function createLayers() {
  return [
    createLayer({
      core: 0.4,
      opacity: [0.55, 0.85],
      radius: [4, 7],
      share: 0.5,
      speed: [0.25, 0.5],
      wind: [-0.18, 0.26],
    }),
    createLayer({
      core: 0.7,
      opacity: [0.8, 1],
      radius: [8, 12],
      share: 0.38,
      speed: [0.55, 0.85],
      wind: [-0.32, 0.44],
    }),
    createLayer({
      core: 0.1,
      opacity: [0.64, 0.92],
      radius: [15, 24],
      share: 0.12,
      speed: [0.95, 1.35],
      wind: [-0.48, 0.62],
    }),
  ];
}

function createLayer({ share, core, ...options }: LayerOptions) {
  const flakes: Snowflake[] = [];
  const config = {
    ...options,
    changeFrequency: 120,
    images: [createFlakeImage(core)],
    rotationSpeed: [0, 0],
  } satisfies Partial<SnowflakeProps>;

  function resize(canvas: HTMLCanvasElement, count: number, rotated: boolean) {
    const target = Math.round(count * share);
    flakes.length = rotated ? 0 : Math.min(flakes.length, target);
    const [min, max] = options.speed;
    while (flakes.length < target) {
      // La librería empieza por encima del lienzo. Avanzar una altura
      // distribuye la nieve desde el primer fotograma.
      const speed = min + Math.random() * (max - min);
      const flake = new Snowflake(canvas, {
        ...config,
        speed: [speed, speed],
        wind: [0, options.wind[1]],
      });
      flake.update(canvas.width, canvas.height, canvas.height / speed);
      flake.updateConfig(config);
      flakes.push(flake);
    }
  }

  return { flakes, resize };
}

export function AmbientSnow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!(canvas && context)) {
      return;
    }

    // SnowfallCanvas crea un bucle y limpia el lienzo por cada instancia.
    // Compartimos ambos entre los tres planos usando sus copos directamente.
    const layers = createLayers();
    let frame = 0;
    let lastTime = 0;

    const observer = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect;
      const wasLandscape = canvas.width > canvas.height;
      const isLandscape = width > height;
      canvas.width = width;
      canvas.height = height;
      const area = width * height;
      const count = Math.min(
        Math.min(width, height) <= 640 ? 44 : 144,
        Math.max(24, Math.round(area / 8000))
      );
      for (const layer of layers) {
        layer.resize(canvas, count, wasLandscape !== isLandscape);
      }
    });

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      const elapsed = time - lastTime;
      // Limita el trabajo en pantallas de alta frecuencia y evita saltos
      // al volver de una pestaña oculta o de una tarea larga.
      if (elapsed < frameTime - 1) {
        return;
      }
      const frames = Math.min(elapsed / frameTime, 3);
      lastTime = time;
      const { width, height } = canvas;
      context.clearRect(0, 0, width, height);
      for (const { flakes } of layers) {
        for (const flake of flakes) {
          flake.update(width, height, frames);
          flake.drawImage(context);
        }
      }
    };

    function syncVisibility() {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        lastTime = performance.now() - frameTime;
        frame = requestAnimationFrame(draw);
      }
    }

    observer.observe(canvas);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      className="pointer-events-none fixed inset-0 -z-10 size-full"
      inert
      ref={ref}
    />
  );
}
