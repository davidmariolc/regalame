import { Link2 } from "lucide-react";
import { useCallback, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { giftListTitle } from "./gift-copy-page";
import { isPurchaseLink } from "./gift-import";
import type { Gift } from "./use-gift-list";

type CopyLinksState =
  | { status: "idle" | "copying" | "empty" | "copied" }
  | { message: string; select: boolean; status: "manual" };

export function GiftLinksButton({ gifts }: { gifts: Gift[] }) {
  const [state, setState] = useState<CopyLinksState>({ status: "idle" });
  const messageId = useId();
  const instructionsId = useId();

  const copy = useCallback(async () => {
    if (state.status === "copying") {
      return;
    }
    const entries = gifts
      .filter(({ link }) => isPurchaseLink(link))
      .map(({ name, link }) => `${name}\n${link}`);
    if (!entries.length) {
      setState({ status: "empty" });
      return;
    }
    const message = [giftListTitle, ...entries].join("\n\n");
    const initialFocus = document.activeElement;
    setState({ status: "copying" });
    try {
      await navigator.clipboard.writeText(message);
      setState({ status: "copied" });
    } catch {
      setState({
        message,
        select: document.activeElement === initialFocus,
        status: "manual",
      });
    }
  }, [gifts, state.status]);

  const selectMessage = useCallback((field: HTMLTextAreaElement | null) => {
    field?.focus();
    field?.select();
  }, []);

  return (
    <>
      <Button
        aria-disabled={state.status === "copying"}
        className="col-span-2 h-11 justify-self-center rounded-full font-extrabold aria-disabled:opacity-50 motion-reduce:transition-none sm:col-span-1 sm:w-full"
        onClick={copy}
        type="button"
        variant="ghost"
      >
        <Link2 aria-hidden="true" />
        Copiar enlaces
      </Button>
      <p
        aria-live="polite"
        className="col-span-full text-center text-sm empty:sr-only"
      >
        {state.status === "copied" && "Enlaces copiados."}
        {state.status === "empty" &&
          "Tu lista todavía no tiene enlaces de compra."}
      </p>
      {state.status === "manual" && (
        <div className="col-span-full text-left">
          <label className="font-bold text-sm" htmlFor={messageId}>
            Mensaje con enlaces de compra
          </label>
          <p className="mb-1 text-sm" id={instructionsId}>
            No se pudo acceder al portapapeles. Selecciona y copia el mensaje.
          </p>
          <textarea
            aria-describedby={instructionsId}
            className="gift-input"
            id={messageId}
            readOnly
            ref={state.select ? selectMessage : undefined}
            rows={4}
            value={state.message}
          />
        </div>
      )}
    </>
  );
}
