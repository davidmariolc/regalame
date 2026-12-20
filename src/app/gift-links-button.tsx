import { Link2 } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { isPurchaseLink } from "./gift-import";
import type { Gift } from "./use-gift-list";

export function giftLinksMessage(gifts: Gift[]) {
  const entries = gifts
    .filter(({ link }) => isPurchaseLink(link))
    .map(({ name, link }) => `${name}\n${link}`);
  return entries.length
    ? ["🎁 Mi lista de regalos", ...entries].join("\n\n")
    : "";
}

type LinkStatus = "idle" | "sharing" | "copied" | "manual";

async function shareLinks(text: string): Promise<LinkStatus> {
  try {
    if (
      typeof navigator.share === "function" &&
      navigator.canShare?.({ text }) !== false
    ) {
      await navigator.share({ text });
      return "idle";
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return "idle";
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "manual";
  }
}

export function GiftLinksButton({ message }: { message: string }) {
  const [status, setStatus] = useState<LinkStatus>("idle");
  const share = useCallback(async () => {
    if (status === "sharing") {
      return;
    }
    setStatus("sharing");
    setStatus(await shareLinks(message));
  }, [message, status]);

  return (
    <>
      <Button
        aria-disabled={status === "sharing"}
        className="mt-1 h-11 w-full rounded-full font-extrabold aria-disabled:opacity-50 motion-reduce:transition-none"
        onClick={share}
        type="button"
        variant="ghost"
      >
        <Link2 aria-hidden="true" />
        Compartir enlaces
      </Button>
      <p
        aria-live="polite"
        className="text-center font-bold text-sm empty:sr-only"
      >
        {status === "copied" && "Enlaces copiados."}
        {status === "manual" && "Selecciona y copia el mensaje."}
      </p>
      {status === "manual" && (
        <textarea
          aria-label="Mensaje con enlaces de compra"
          className="gift-input mt-2 w-full"
          readOnly
          rows={3}
          value={message}
        />
      )}
    </>
  );
}
