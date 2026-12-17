const maxSide = 800;

export async function prepareGiftPhoto(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(
      1,
      maxSide / Math.max(image.naturalWidth, image.naturalHeight)
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas no disponible");
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/webp", 0.86);
    if (photo === "data:,") {
      throw new Error("No se pudo exportar la foto");
    }
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
