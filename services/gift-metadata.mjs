import { DomUtils, parseDocument } from "htmlparser2";
import { getGiftStore } from "../src/lib/gift-store.mjs";

const maxHtmlBytes = 3 * 1024 * 1024;
const maxRedirects = 3;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const upstreamTimeout = 6000;

function findProduct(data) {
  if (Array.isArray(data)) {
    for (const item of data) {
      const product = findProduct(item);
      if (product) {
        return product;
      }
    }
  } else if (data && typeof data === "object") {
    if ([data["@type"]].flat().includes("Product")) {
      return data;
    }
    return findProduct(data["@graph"]);
  }
}

function readProduct(head) {
  for (const script of DomUtils.getElementsByTagName("script", head)) {
    if (script.attribs.type === "application/ld+json") {
      try {
        const product = findProduct(JSON.parse(DomUtils.textContent(script)));
        if (product) {
          return product;
        }
      } catch {
        // Otras etiquetas del documento aún pueden contener metadatos válidos.
      }
    }
  }
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function absolutePhoto(photo, base) {
  if (!photo) {
    return "";
  }
  try {
    const url = new URL(photo, base);
    if (url.protocol === "https:" && !(url.username || url.password)) {
      return url.href;
    }
  } catch {
    return "";
  }
  return "";
}

function extractGift(html, store, url) {
  const head = DomUtils.getElementsByTagName(
    "head",
    parseDocument(html),
    true,
    1
  );
  const tags = new Map();
  for (const meta of DomUtils.getElementsByTagName("meta", head)) {
    const key = meta.attribs.property || meta.attribs.name;
    const value = text(meta.attribs.content);
    if (key && value && !tags.has(key)) {
      tags.set(key, value);
    }
  }
  const product = readProduct(head);
  const [image] = [product?.image].flat();
  const title = tags.get("og:title") || tags.get("twitter:title");
  const photo =
    tags.get("og:image") ||
    tags.get("twitter:image") ||
    tags.get("og:image:url");
  const isProduct = ["og:product", "product"].includes(tags.get("og:type"));
  const name = text(product?.name) || text(title);
  if (!(name && (product || isProduct || photo))) {
    throw new Error("La página no contiene los datos del regalo.");
  }
  return {
    name,
    photoUrl:
      absolutePhoto(text(image?.url || image?.contentUrl || image), url) ||
      absolutePhoto(photo, url),
    store,
  };
}

async function readHtml(response) {
  const decoder = new TextDecoder();
  let html = "";
  let totalBytes = 0;
  for await (const chunk of response.body) {
    totalBytes += chunk.byteLength;
    if (totalBytes > maxHtmlBytes) {
      throw new Error("La página superó el tamaño permitido.");
    }
    html += decoder.decode(chunk, { stream: true });
  }
  return html + decoder.decode();
}

async function fetchGiftPage(
  url,
  fetchPage,
  signal,
  redirectsLeft = maxRedirects
) {
  const response = await fetchPage(url, {
    headers: { Accept: "text/html" },
    redirect: "manual",
    signal,
  });
  if (redirectStatuses.has(response.status)) {
    await response.body?.cancel();
    const location = response.headers.get("location");
    const nextStore = location && getGiftStore(new URL(location, url).href);
    if (!(redirectsLeft && nextStore && nextStore.url.origin === url.origin)) {
      throw new Error("La tienda devolvió una redirección no admitida.");
    }
    return fetchGiftPage(nextStore.url, fetchPage, signal, redirectsLeft - 1);
  }
  if (
    response.ok &&
    response.body &&
    response.headers.get("content-type")?.startsWith("text/html")
  ) {
    return { html: await readHtml(response), url };
  }
  await response.body?.cancel();
  throw new Error("La tienda rechazó la consulta.");
}

/**
 * @param {Request} request
 * @param {{ allowedOrigin: string, fetchPage?: (url: URL, init: RequestInit) => Promise<Response>, pathname?: string }} options
 */
export async function handleGiftMetadata(
  request,
  { allowedOrigin, fetchPage = fetch, pathname = "/gift-metadata" }
) {
  const headers = new Headers({
    "cache-control": "no-store",
    vary: "Origin",
  });
  const origin = request.headers.get("origin");
  const failure = (status, error) =>
    Response.json({ error }, { headers, status });
  if (origin && origin !== allowedOrigin) {
    return failure(403, "Origen no permitido.");
  }
  if (origin) {
    headers.set("access-control-allow-origin", allowedOrigin);
  }
  const endpoint = new URL(request.url);
  if (endpoint.pathname !== pathname) {
    return failure(404, "Ruta no disponible.");
  }
  if (request.method !== "GET") {
    headers.set("allow", "GET");
    return failure(405, "Método no permitido.");
  }
  const store = getGiftStore(endpoint.searchParams.get("url"));
  if (!store) {
    return failure(400, "Enlace de tienda no compatible.");
  }
  const timeout = AbortSignal.timeout(upstreamTimeout);
  try {
    const signal = AbortSignal.any([request.signal, timeout]);
    const { html, url } = await fetchGiftPage(store.url, fetchPage, signal);
    return Response.json(extractGift(html, store.name, url), { headers });
  } catch {
    if (timeout.aborted) {
      return failure(504, "La tienda tardó demasiado en responder.");
    }
    return failure(502, "La tienda rechazó la consulta.");
  }
}
