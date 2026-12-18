import { copyHeight, copyWidth, fitGiftText } from "./gift-copy-page";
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
  const angle =
    (pixels(style.getPropertyValue("--stripe-angle")) * Math.PI) / 180;
  const stripe =
    (bounds.width * pixels(style.getPropertyValue("--stripe-width"))) / 100;
  const gap =
    (bounds.width * pixels(style.getPropertyValue("--stripe-gap"))) / 100;
  const height =
    (bounds.width * pixels(style.getPropertyValue("--stripe-height"))) / 100;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const length = bounds.width * dx + height * dy;
  const accent = style.getPropertyValue("--accent");
  const trim = style.getPropertyValue("--trim");
  const paper = style.getPropertyValue("--paper");

  for (const y of [bounds.top, bounds.bottom - height]) {
    const gradient = context.createLinearGradient(
      bounds.x,
      y,
      bounds.x + length * dx,
      y + length * dy
    );
    for (let start = 0; start < length; start += 2 * (stripe + gap)) {
      const middle = start + stripe + gap;
      for (const [color, from, to] of [
        [accent, start, start + stripe],
        [paper, start + stripe, middle],
        [trim, middle, middle + stripe],
        [paper, middle + stripe, middle + stripe + gap],
      ] as const) {
        gradient.addColorStop(Math.min(from / length, 1), color);
        gradient.addColorStop(Math.min(to / length, 1), color);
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
  const lines = new Map<number, { content: string; left: number }>();
  let offset = 0;

  // Measure the browser's actual line breaks, including overflow-wrap in dense cards.
  for (const character of text.data) {
    range.setStart(text, offset);
    offset += character.length;
    range.setEnd(text, offset);
    const bounds = range.getBoundingClientRect();
    if (!bounds.width) {
      continue;
    }
    const line = lines.get(bounds.top);
    if (line) {
      line.content += character;
      line.left = Math.min(line.left, bounds.left);
    } else {
      lines.set(bounds.top, { content: character, left: bounds.left });
    }
  }
  for (const [top, { content, left }] of lines) {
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

async function decodeImage(image: HTMLImageElement) {
  try {
    await image.decode();
  } catch (error) {
    if (!image.hasAttribute("data-gift-photo")) {
      throw error;
    }
    image.src = "/regalame.svg";
    image.classList.replace(styles.giftImage, styles.giftIllustration);
    await image.decode();
  }
}

export async function prepareCopyPages(host: HTMLElement) {
  await Promise.all([
    document.fonts.ready,
    ...Array.from(host.querySelectorAll("img"), decodeImage),
  ]);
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
