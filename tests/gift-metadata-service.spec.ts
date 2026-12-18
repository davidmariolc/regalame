import { expect, test } from "@playwright/test";
import { handleGiftMetadata } from "../services/gift-metadata.mjs";

const origin = "https://regalame.example";
const falabella =
  "https://www.falabella.com.pe/falabella-pe/product/20514461/zapatillas-urbanas-mujer-new-balance-530/20514462";
const oechsle =
  "https://www.oechsle.pe/lentes-calvin-klein-ckj23652s-5419540-unisex-3092003/p";
const hm = "https://pe.hm.com/1240866008-9999/p";
const ripley =
  "https://simple.ripley.com.pe/pantalon-regular-mujer-marquis-2074372397028?color_80=Azul+Marino";

function request(link: string) {
  const endpoint = new URL("https://servicio.example/gift-metadata");
  endpoint.searchParams.set("url", link);
  return new Request(endpoint, { headers: { Origin: origin } });
}

test("extrae nombre, tienda y foto del HTML de la tienda sin exigir CORS a la tienda", async () => {
  const response = await handleGiftMetadata(request(falabella), {
    allowedOrigin: origin,
    fetchPage: () =>
      Promise.resolve(
        new Response(
          `<html><head>
            <meta property="og:title" content="Navidad | Falabella Perú">
            <script type="application/ld+json">
              {"@graph":[{"@type":"Product","name":"Zapatillas New Balance 530","image":["/foto.jpg"]}]}
            </script></head></html>`,
          { headers: { "content-type": "text/html" } }
        )
      ),
  });

  expect(response.status).toBe(200);
  expect(response.headers.get("access-control-allow-origin")).toBe(origin);
  await expect(response.json()).resolves.toEqual({
    name: "Zapatillas New Balance 530",
    photoUrl: "https://www.falabella.com.pe/foto.jpg",
    store: "Falabella",
  });
});

for (const [link, name, store] of [
  [oechsle, "Lentes Calvin Klein", "Oechsle"],
  [hm, "Gorra en twill de algodón", "H&M"],
]) {
  test(`lee Open Graph de ${store} después de una redirección dentro de la tienda`, async () => {
    const canonical = new URL("/regalo/p", link).href;
    const seen: string[] = [];
    const response = await handleGiftMetadata(request(link), {
      allowedOrigin: origin,
      fetchPage: (url: URL) => {
        seen.push(url.href);
        if (url.href !== canonical) {
          return Promise.resolve(Response.redirect(canonical));
        }
        return Promise.resolve(
          new Response(
            `<html><head><meta property="og:type" content="og:product">
              <meta property="og:title" content="${name}">
              <meta property="og:image" content="foto.jpg"></head></html>`,
            { headers: { "content-type": "text/html" } }
          )
        );
      },
    });

    expect(seen).toEqual([link, canonical]);
    await expect(response.json()).resolves.toEqual({
      name,
      photoUrl: new URL("foto.jpg", canonical).href,
      store,
    });
  });
}

test("descarta enlaces externos y redirecciones fuera de la tienda", async () => {
  const outside = "https://example.org/regalo/p";
  const seen: string[] = [];
  const options = {
    allowedOrigin: origin,
    fetchPage: (url: URL) => {
      seen.push(url.href);
      return Promise.resolve(Response.redirect(outside));
    },
  };

  expect((await handleGiftMetadata(request(outside), options)).status).toBe(
    400
  );
  expect((await handleGiftMetadata(request(hm), options)).status).toBe(502);
  expect(seen).toEqual([hm]);
});

test("devuelve un error si Ripley responde con una página de bloqueo", async () => {
  const response = await handleGiftMetadata(request(ripley), {
    allowedOrigin: origin,
    fetchPage: () =>
      Promise.resolve(
        new Response("<title>Ups! Ripley.com Perú | Blocked</title>", {
          headers: { "content-type": "text/html" },
          status: 403,
        })
      ),
  });
  expect(response.status).toBe(502);
  await expect(response.json()).resolves.toEqual({
    error: "La tienda rechazó la consulta.",
  });
});
