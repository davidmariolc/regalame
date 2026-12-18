import { Link2 } from "lucide-react";
import {
  type ClipboardEvent,
  type RefObject,
  type SubmitEvent,
  useCallback,
  useEffect,
  useId,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { isPurchaseLink, purchaseLinkError } from "./gift-import";

export function GiftLinkEntry({
  disabled,
  inputRef,
  onImport,
}: {
  disabled: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onImport: (link: string) => void;
}) {
  const [entryInvalid, setEntryInvalid] = useState(false);
  const entryErrorId = useId();

  useEffect(() => {
    inputRef.current?.focus();
  }, [inputRef]);

  const openFromLink = useCallback(
    (link: string) => {
      setEntryInvalid(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      onImport(link);
    },
    [inputRef, onImport]
  );

  const clearEntryError = useCallback(() => setEntryInvalid(false), []);

  const pasteEntry = useCallback(
    (event: ClipboardEvent<HTMLInputElement>) => {
      const link = event.clipboardData.getData("text/plain").trim();
      if (isPurchaseLink(link)) {
        event.preventDefault();
        openFromLink(link);
      }
    },
    [openFromLink]
  );

  const submitEntry = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const link = inputRef.current?.value.trim() ?? "";
      if (isPurchaseLink(link)) {
        openFromLink(link);
      } else {
        setEntryInvalid(true);
        inputRef.current?.focus();
      }
    },
    [inputRef, openFromLink]
  );

  return (
    <form className="w-full sm:max-w-xs" noValidate onSubmit={submitEntry}>
      <div className="relative">
        <input
          aria-describedby={entryInvalid ? entryErrorId : undefined}
          aria-invalid={entryInvalid}
          aria-label="Pega el enlace del regalo"
          className="gift-input h-13 pr-14 max-[370px]:text-[15px]"
          disabled={disabled}
          onChange={clearEntryError}
          onPaste={pasteEntry}
          placeholder="Pega el enlace"
          ref={inputRef}
          type="url"
        />
        <Button
          aria-label="Leer enlace"
          className="absolute top-1/2 right-1.5 size-11 -translate-y-1/2 rounded-full"
          disabled={disabled}
          size="icon"
          type="submit"
          variant="ghost"
        >
          <Link2 aria-hidden="true" className="size-5" />
        </Button>
      </div>
      {!!entryInvalid && (
        <p
          className="mt-1 text-destructive text-sm"
          id={entryErrorId}
          role="alert"
        >
          {purchaseLinkError}
        </p>
      )}
    </form>
  );
}
