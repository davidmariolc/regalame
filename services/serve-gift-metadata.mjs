import { createServer } from "node:http";
import { handleGiftMetadata } from "./gift-metadata.mjs";

const allowedOrigin = process.env.REGALAME_ORIGIN;
if (!allowedOrigin || new URL(allowedOrigin).origin !== allowedOrigin) {
  throw new Error("Configura REGALAME_ORIGIN con el origen de Regalitos.");
}

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4175);

createServer(async (incoming, outgoing) => {
  try {
    const controller = new AbortController();
    outgoing.once("close", () => controller.abort());
    const request = new Request(new URL(incoming.url, "http://localhost"), {
      headers: incoming.headers,
      method: incoming.method,
      signal: controller.signal,
    });
    const response = await handleGiftMetadata(request, { allowedOrigin });
    if (!outgoing.destroyed) {
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
    }
  } catch {
    if (!(outgoing.headersSent || outgoing.destroyed)) {
      outgoing.writeHead(400).end();
    }
  }
}).listen(port, host);
