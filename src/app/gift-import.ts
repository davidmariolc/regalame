import { getGiftStore } from "@/lib/gift-store.mjs";
import { prepareGiftPhoto } from "./gift-photo";

const purchaseLink = /^https?:\/\/[^/\\\s][^\\\s]*$/i;
export const purchaseLinkError =
  "Usa una dirección válida que empiece por http:// o https://.";

function parseUrl(value: string, base?: string) {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

export function isPurchaseLink(link: string) {
  return purchaseLink.test(link) && Boolean(parseUrl(link));
}

async function readStoreResponse(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    credentials: "omit",
    mode: "cors",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok) {
    throw new Error("No se pudo leer la tienda");
  }
  return response;
}

export async function readGiftMetadata(link: string, signal: AbortSignal) {
  const endpoint = process.env.NEXT_PUBLIC_GIFT_METADATA_URL;
  if (endpoint && getGiftStore(link)) {
    try {
      const url = new URL(endpoint);
      url.searchParams.set("url", link);
      const response = await readStoreResponse(url.href, signal);
      const { name, photoUrl, store } = await response.json();
      if (
        typeof name === "string" &&
        name &&
        typeof photoUrl === "string" &&
        typeof store === "string"
      ) {
        return { name, photoUrl, store };
      }
    } catch {
      signal.throwIfAborted();
    }
  }
  const response = await readStoreResponse(link, signal);
  // El contenido de la plantilla permanece inerte, fuera del documento.
  const template = document.createElement("template");
  template.innerHTML = await response.text();
  const { content } = template;
  function meta(key: string) {
    return (
      content
        .querySelector(`meta[property="${key}"], meta[name="${key}"]`)
        ?.getAttribute("content")
        ?.trim() ?? ""
    );
  }
  const title = content.querySelector("title")?.textContent.trim() ?? "";
  const photo =
    meta("og:image") || meta("twitter:image") || meta("og:image:url");
  return {
    name: meta("og:title") || meta("twitter:title") || title,
    photoUrl: photo && (parseUrl(photo, response.url || link)?.href ?? photo),
    store: meta("og:site_name") || meta("application-name"),
  };
}

export async function readGiftPhoto(url: string, signal: AbortSignal) {
  if (!isPurchaseLink(url)) {
    throw new Error("Dirección de foto inválida");
  }
  const response = await readStoreResponse(url, signal);
  const photo = await prepareGiftPhoto(await response.blob());
  signal.throwIfAborted();
  return photo;
}
