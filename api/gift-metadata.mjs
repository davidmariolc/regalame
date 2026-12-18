import { handleGiftMetadata } from "../services/gift-metadata.mjs";

export function GET(request) {
  const allowedOrigin = process.env.REGALAME_ORIGIN;
  if (!allowedOrigin) {
    return Response.json(
      { error: "Servicio sin configurar." },
      { status: 503 }
    );
  }
  return handleGiftMetadata(request, {
    allowedOrigin,
    pathname: "/api/gift-metadata",
  });
}
