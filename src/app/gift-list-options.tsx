import { Ellipsis, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { type RefObject, useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export function GiftListOptions({
  addButton,
  onClear,
  showClearOption,
}: {
  addButton: RefObject<HTMLButtonElement | null>;
  onClear: () => Promise<void>;
  showClearOption: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [failed, setFailed] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const openingConfirmation = useRef<boolean>(false);

  const openConfirmation = useCallback(() => {
    openingConfirmation.current = true;
    setFailed(false);
    setConfirming(true);
  }, []);

  const closeMenu = useCallback((event: Event) => {
    if (openingConfirmation.current) {
      event.preventDefault();
      openingConfirmation.current = false;
    }
  }, []);

  const closeConfirmation = useCallback(
    (event: Event) => {
      event.preventDefault();
      (menuButton.current ?? addButton.current)?.focus();
    },
    [addButton]
  );

  const confirm = useCallback(async () => {
    setClearing(true);
    setFailed(false);
    try {
      await onClear();
      setConfirming(false);
    } catch {
      setFailed(true);
    } finally {
      setClearing(false);
    }
  }, [onClear]);

  return (
    <>
      {!!showClearOption && (
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button
              aria-label="Opciones de la lista"
              className="size-11 rounded-full"
              ref={menuButton}
              size="icon"
              title="Opciones de la lista"
              type="button"
              variant="outline"
            >
              <Ellipsis aria-hidden="true" className="size-5" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              className="z-30 rounded-2xl border bg-popover p-1 shadow-lg"
              onCloseAutoFocus={closeMenu}
              sideOffset={6}
            >
              <DropdownMenu.Item
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 font-bold text-destructive outline-none data-highlighted:bg-accent"
                onSelect={openConfirmation}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Limpiar mi lista
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
      <Dialog
        onOpenChange={clearing ? undefined : setConfirming}
        open={confirming}
      >
        <DialogContent
          className="rounded-3xl"
          onCloseAutoFocus={closeConfirmation}
          showCloseButton={false}
        >
          <DialogTitle className="font-black text-2xl">
            ¿Limpiar mi lista?
          </DialogTitle>
          <DialogDescription>
            Se borrarán todos tus regalos y el nombre de la lista. Esta acción
            es definitiva.
          </DialogDescription>
          {!!failed && (
            <p className="font-bold text-destructive text-sm" role="alert">
              No se pudo limpiar la lista. Vuelve a intentarlo.
            </p>
          )}
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <DialogClose asChild>
              <Button
                className="h-12 rounded-full font-extrabold"
                disabled={clearing}
                type="button"
                variant="outline"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              className="h-12 rounded-full font-extrabold"
              disabled={clearing}
              onClick={confirm}
              type="button"
              variant="destructive"
            >
              Limpiar mi lista
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
