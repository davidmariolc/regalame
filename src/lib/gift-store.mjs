const stores = new Map([
  [
    "www.falabella.com.pe",
    {
      name: "Falabella",
      path: /^\/falabella-pe\/product\/\d+(?:\/[a-z\d-]+){0,2}\/?$/i,
    },
  ],
  ["www.oechsle.pe", { name: "Oechsle", path: /^\/[a-z\d-]+\/p\/?$/i }],
  ["pe.hm.com", { name: "H&M", path: /^\/[a-z\d-]+\/p\/?$/i }],
  ["simple.ripley.com.pe", { name: "Ripley", path: /^\/[a-z\d-]+-\d+\/?$/i }],
]);

export function getGiftStore(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  const store = stores.get(url.hostname);
  if (
    !(store?.path.test(url.pathname) && url.protocol === "https:") ||
    url.port ||
    url.username ||
    url.password
  ) {
    return null;
  }
  url.hash = "";
  return { name: store.name, url };
}
