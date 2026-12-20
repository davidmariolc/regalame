import { motion } from "motion/react";
import Image from "next/image";
import {
  type CSSProperties,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import styles from "./gift-preview.module.css";
import type { Gift } from "./use-gift-list";
import { useReducedMotion } from "./use-reduced-motion";

export const templates = [
  { character: "Papá Noel", id: "clasica", name: "Clásica" },
  { character: "Reno", id: "bosque", name: "Bosque" },
  { character: "Muñeco de nieve", id: "nochebuena", name: "Nochebuena" },
] as const;
export type Template = (typeof templates)[number];

const titleLead = "Mi lista de";
const titleEmphasis = "regalos navideños";
export const giftListTitle = `${titleLead} ${titleEmphasis}`;

export const copyWidth = 1080;
export const copyHeight = 1350;
export const stripeAngle = 120;
export const stripeHeight = 1.2;
export const stripePeriod = 5.2;
export const stripeBands = [
  ["--accent", 0, 2],
  ["--paper", 2, 2.6],
  ["--trim", 2.6, 4.6],
  ["--paper", 4.6, stripePeriod],
] as const;

const sheetStyle = {
  "--stripe-height": `${stripeHeight}cqw`,
  "--stripe-pattern": `repeating-linear-gradient(${stripeAngle}deg, ${stripeBands
    .map(([color, start, end]) => `var(${color}) ${start}cqw ${end}cqw`)
    .join(", ")})`,
} as CSSProperties;
const giftsPerPage = 6;

export function paginateGifts(gifts: Gift[]) {
  const pages: Gift[][] = [];
  for (let offset = 0; offset < gifts.length; offset += giftsPerPage) {
    pages.push(gifts.slice(offset, offset + giftsPerPage));
  }
  return pages;
}

export function fitGiftText(slot: HTMLElement) {
  // Fit the longest names and descriptions inside the fixed 4:5 page.
  slot.style.removeProperty("--type-scale");
  slot.style.removeProperty("--description-columns");
  for (
    let percent = 95;
    slot.scrollHeight > slot.clientHeight && percent >= 40;
    percent -= 5
  ) {
    slot.style.setProperty("--type-scale", String(percent / 100));
  }
  // Con 100 caracteres puede haber hasta 99 líneas. En una tarjeta densa caben unas cinco por columna.
  for (
    let columns = 2;
    slot.scrollHeight > slot.clientHeight && columns <= 20;
    columns += 1
  ) {
    slot.style.setProperty("--description-columns", String(columns));
  }
}

const snowflakes = [
  { left: "9%", top: "14%" },
  { left: "85%", top: "24%" },
  { left: "13%", top: "72%" },
  { left: "83%", top: "76%" },
];

function PageGift({ capture, gift }: { capture: boolean; gift: Gift }) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const textSlot = useRef<HTMLDivElement>(null);
  const textContent = useRef<HTMLDivElement>(null);
  const photo = failedPhoto === gift.photo ? undefined : gift.photo;
  const handlePhotoError = useCallback(() => {
    if (photo) {
      setFailedPhoto(photo);
    }
  }, [photo]);

  useLayoutEffect(() => {
    const slot = textSlot.current;
    const content = textContent.current;
    if (!(slot && content)) {
      return;
    }
    const fit = () => fitGiftText(slot);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(slot);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <li
      className={styles.gift}
      data-purchase-link={capture ? gift.link || undefined : undefined}
    >
      <div className={styles.photo}>
        <Image
          alt={photo ? "Foto del regalo" : "Regalo navideño"}
          className={photo ? styles.giftImage : styles.giftIllustration}
          crossOrigin={capture ? "anonymous" : undefined}
          data-gift-photo={photo ? "" : undefined}
          fill
          loading={capture ? "eager" : undefined}
          onError={capture ? undefined : handlePhotoError}
          src={photo ?? "/regalitos.svg"}
        />
      </div>
      <div className={styles.giftText} ref={textSlot}>
        <div ref={textContent}>
          <h3 className={styles.giftName}>{gift.name}</h3>
          {!!gift.description && (
            <p className={styles.giftDescription}>{gift.description}</p>
          )}
          {!!gift.store && <p className={styles.giftStore}>{gift.store}</p>}
        </div>
      </div>
    </li>
  );
}

export function GiftCopyPage({
  capture = false,
  gifts,
  number,
  owner,
  template,
  total,
}: {
  capture?: boolean;
  gifts: Gift[];
  number: number;
  owner: string;
  template: Template;
  total: number;
}) {
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = capture || prefersReducedMotion;
  return (
    <article
      aria-label="Página de la vista previa"
      className={styles.paper}
      data-template={template.id}
      style={capture ? { maxWidth: "none", width: copyWidth } : undefined}
    >
      <div className={styles.sheet} style={sheetStyle}>
        <header className={styles.header}>
          <div>
            <h2 className={styles.title}>
              {titleLead} <span>{titleEmphasis}</span>
            </h2>
            {!!owner.trim() && (
              <p className={styles.signature}>Con cariño, {owner.trim()}</p>
            )}
          </div>
          <div className={styles.illustration}>
            <motion.div
              animate={
                reduceMotion
                  ? { opacity: 1, rotate: 0, y: 0 }
                  : { opacity: 1, rotate: [0, -6, 4, 0], y: [0, -3, 0] }
              }
              className={styles.character}
              initial={reduceMotion ? false : { opacity: 0.25 }}
              key={template.id}
              transition={{ duration: reduceMotion ? 0 : 0.65 }}
            >
              <Image
                alt={template.character}
                fill
                loading={capture ? "eager" : undefined}
                src={`/plantillas/${template.id}.webp`}
              />
            </motion.div>
            {snowflakes.map((position, index) => (
              <motion.span
                animate={
                  reduceMotion
                    ? { opacity: 0.35, y: 0 }
                    : { opacity: [0.35, 0.75, 0.35], y: [0, 5, 0] }
                }
                aria-hidden="true"
                className={styles.snowflake}
                key={position.left + position.top}
                style={position}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { delay: index * 0.25, duration: 1.6, repeat: 1 }
                }
              >
                ❄︎
              </motion.span>
            ))}
          </div>
        </header>
        <ol
          className={styles.gifts}
          data-horizontal={total > 1 || gifts.length > 4}
          data-sparse={gifts.length <= 2}
          // Safari removes list semantics when list-style is none.
          // biome-ignore lint/a11y/noRedundantRoles: Se conserva la semántica de lista en Safari.
          role="list"
          style={{ "--rows": Math.ceil(gifts.length / 2) } as CSSProperties}
        >
          {gifts.map((gift) => (
            <PageGift capture={capture} gift={gift} key={gift.id} />
          ))}
        </ol>
        <footer className={styles.footer}>
          <span>Regalitos</span>
          {total > 1 && (
            <span>
              {number} / {total}
            </span>
          )}
        </footer>
      </div>
    </article>
  );
}
