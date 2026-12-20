import { useEffect, useRef } from "react";
import { SnowfallCanvas, type SnowfallCanvasConfig } from "react-snowfall";

// react-snowfall solo aplica opacidad individual a copos dibujados con imágenes.
function createFlake() {
  const flake = document.createElement("canvas");
  flake.width = 16;
  flake.height = 16;
  const context = flake.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(8, 8, 0, 8, 8, 8);
    gradient.addColorStop(0, "white");
    gradient.addColorStop(0.58, "white");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 16, 16);
  }
  return flake;
}

export function AmbientSnow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) {
      return;
    }
    const config: Partial<SnowfallCanvasConfig> = {
      images: [createFlake()],
      opacity: [0.52, 0.98],
      radius: [4, 9],
      rotationSpeed: [0, 0],
      speed: [0.35, 0.85],
      wind: [-0.12, 0.18],
    };
    let snow: SnowfallCanvas | undefined;

    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = canvas;
      canvas.width = clientWidth;
      canvas.height = clientHeight;
      const area = clientWidth * clientHeight;
      const snowflakeCount = Math.min(
        72,
        Math.max(12, Math.round(area / 16_000))
      );
      const options = { ...config, snowflakeCount };
      if (snow) {
        snow.updateConfig(options);
      } else {
        snow = new SnowfallCanvas(canvas, options);
        if (document.hidden) {
          snow.pause();
        }
      }
    });

    function syncVisibility() {
      snow?.pause();
      if (!document.hidden) {
        snow?.play();
      }
    }

    observer.observe(canvas);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      observer.disconnect();
      snow?.pause();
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
