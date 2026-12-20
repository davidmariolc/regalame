import {
  copyHeight,
  copyWidth,
  fitGiftText,
  stripeAngle,
  stripeBands,
  stripeHeight,
  stripePeriod,
} from "./gift-copy-page";
import styles from "./gift-preview.module.css";

const pixels = Number.parseFloat;

function shape(
  context: CanvasRenderingContext2D,
  bounds: DOMRect,
  radius: string
) {
  context.beginPath();
  const corner = radius.endsWith("%")
    ? (Math.min(bounds.width, bounds.height) * pixels(radius)) / 100
    : pixels(radius);
  context.roundRect(bounds.x, bounds.y, bounds.width, bounds.height, corner);
}

function paintTrim(
  context: CanvasRenderingContext2D,
  bounds: DOMRect,
  style: CSSStyleDeclaration
) {
  const angle = (stripeAngle * Math.PI) / 180;
  const unit = bounds.width / 100;
  const height = stripeHeight * unit;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const length = bounds.width * dx + height * dy;
  const period = stripePeriod * unit;
  const bands = stripeBands.map(([color, from, to]) => ({
    color: style.getPropertyValue(color),
    from: from * unit,
    to: to * unit,
  }));

  for (const y of [bounds.top, bounds.bottom - height]) {
    const gradient = context.createLinearGradient(
      bounds.x,
      y,
      bounds.x + length * dx,
      y + length * dy
    );
    for (let offset = 0; offset < length; offset += period) {
      for (const { color, from, to } of bands) {
        gradient.addColorStop(Math.min((offset + from) / length, 1), color);
        gradient.addColorStop(Math.min((offset + to) / length, 1), color);
      }
    }
    context.fillStyle = gradient;
    context.fillRect(bounds.x, y, bounds.width, height);
  }
}

function paintText(
  context: CanvasRenderingContext2D,
  text: Text,
  style: CSSStyleDeclaration
) {
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.fillStyle = style.color;
  context.letterSpacing =
    style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  const range = document.createRange();
  const lines: { content: string; left: number; top: number }[] = [];
  let offset = 0;

  // Measure the browser's actual line breaks, including overflow-wrap in dense cards.
  for (const character of text.data) {
    range.setStart(text, offset);
    offset += character.length;
    range.setEnd(text, offset);
    const bounds = range.getBoundingClientRect();
    // Ignore collapsed whitespace while retaining zero-width text formatting.
    if (!(bounds.height && (bounds.width || character.trim()))) {
      continue;
    }
    // Dos columnas pueden compartir coordenada vertical. Agrupar solo los caracteres consecutivos.
    const line = lines.at(-1);
    if (line && line.top === bounds.top) {
      line.content += character;
      line.left = Math.min(line.left, bounds.left);
    } else {
      lines.push({ content: character, left: bounds.left, top: bounds.top });
    }
  }
  for (const { top, content, left } of lines) {
    const { fontBoundingBoxAscent } = context.measureText(content);
    context.fillText(content, left, top + fontBoundingBoxAscent);
  }
}

function paintImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  bounds: DOMRect
) {
  const scale = Math.min(
    bounds.width / image.naturalWidth,
    bounds.height / image.naturalHeight
  );
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.drawImage(
    image,
    bounds.x + (bounds.width - width) / 2,
    bounds.y + (bounds.height - height) / 2,
    width,
    height
  );
}

// The copy uses the layout and computed styles of the same page shown in the preview.
function paintPageElement(
  context: CanvasRenderingContext2D,
  element: HTMLElement
) {
  const bounds = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  context.save();
  context.globalAlpha *= Number(style.opacity);
  shape(context, bounds, style.borderTopLeftRadius);
  context.fillStyle = style.backgroundColor;
  context.fill();
  if (element.classList.contains(styles.sheet)) {
    paintTrim(context, bounds, style);
  } else if (style.borderLeftWidth === "0px") {
    context.fillStyle = style.borderTopColor;
    context.fillRect(
      bounds.x,
      bounds.y,
      bounds.width,
      pixels(style.borderTopWidth)
    );
    const bottomBorder = pixels(style.borderBottomWidth);
    context.fillStyle = style.borderBottomColor;
    context.fillRect(
      bounds.x,
      bounds.bottom - bottomBorder,
      bounds.width,
      bottomBorder
    );
  } else {
    context.strokeStyle = style.borderLeftColor;
    context.lineWidth = pixels(style.borderLeftWidth);
    context.stroke();
  }
  if (style.overflow === "hidden") {
    context.clip();
  }
  if (element instanceof HTMLImageElement) {
    paintImage(context, element, bounds);
  }
  for (const child of element.childNodes) {
    if (child instanceof HTMLElement) {
      paintPageElement(context, child);
    } else if (child instanceof Text) {
      paintText(context, child, style);
    }
  }
  context.restore();
}

async function decodeImage(image: HTMLImageElement, signal: AbortSignal) {
  try {
    await image.decode();
  } catch (error) {
    signal.throwIfAborted();
    if (!image.hasAttribute("data-gift-photo")) {
      throw error;
    }
    image.src = "/regalitos.svg";
    image.classList.replace(styles.giftImage, styles.giftIllustration);
    await image.decode();
  }
}

export async function prepareCopyPages(host: HTMLElement, signal: AbortSignal) {
  await Promise.all([
    document.fonts.ready,
    ...Array.from(host.querySelectorAll("img"), (image) =>
      decodeImage(image, signal)
    ),
  ]);
  signal.throwIfAborted();
  for (const slot of host.querySelectorAll<HTMLElement>(
    `.${styles.giftText}`
  )) {
    fitGiftText(slot);
  }
}

export function renderCopyPage(page: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.width = copyWidth;
  canvas.height = copyHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas no disponible");
  }
  const { x, y } = page.getBoundingClientRect();
  context.translate(-x, -y);
  paintPageElement(context, page);
  return canvas;
}

export function encodeCopyPage(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("No se pudo crear el PNG"));
      }
    }, "image/png");
  });
}
