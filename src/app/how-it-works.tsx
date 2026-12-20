"use client";

import { CircleHelp } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AmbientSnow } from "./ambient-snow";
import { useButtonSounds } from "./use-button-sounds";
import { useCheckboxPreference } from "./use-checkbox-preference";
import { giftLimit } from "./use-gift-list";
import { useReducedMotion } from "./use-reduced-motion";

export function HowItWorks() {
  const { changeSound, enabled } = useButtonSounds();
  const reducedMotion = useReducedMotion();
  const snow = useCheckboxPreference("regalame:snow", true);
  const showSnow = snow.checked && !reducedMotion;

  return (
    <Dialog>
      {!!showSnow && <AmbientSnow />}
      <MotionConfig reducedMotion="user">
        <DialogTrigger asChild>
          <Button
            asChild
            className="h-11 rounded-full font-extrabold text-[clamp(13px,2.1vw,16px)] transition-colors hover:bg-transparent"
            variant="ghost"
          >
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
              <CircleHelp aria-hidden="true" className="max-[350px]:hidden" />
              Cómo funciona
            </motion.button>
          </Button>
        </DialogTrigger>
      </MotionConfig>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-3xl p-7">
        <DialogTitle className="pr-8 font-black text-2xl">
          Tu lista de regalos
        </DialogTitle>
        <DialogDescription className="text-base leading-relaxed">
          Tu lista se guarda automáticamente en este navegador. Si borras los
          datos del sitio, puedes perderla.
        </DialogDescription>
        <ol className="list-decimal space-y-3 pl-5 font-semibold marker:font-black marker:text-primary">
          <li>Si quieres, escribe tu nombre para firmar la lista.</li>
          <li>
            Elige «Anotar mi primer regalo» para escribirlo a mano o «Pegar un
            enlace» para leer los datos de una tienda. Revisa el nombre y añade
            los detalles o una foto.
          </li>
          <li>
            Guarda hasta {giftLimit} regalos. Usa el lápiz para editar
            cualquiera de ellos.
          </li>
        </ol>
        <div className="border-t pt-2 font-bold">
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              checked={enabled}
              className="size-5 accent-secondary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              onChange={changeSound}
              type="checkbox"
            />
            Sonidos de los botones
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-default">
            <input
              aria-describedby={reducedMotion ? "snow-motion" : undefined}
              checked={showSnow}
              className="size-5 accent-secondary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              disabled={reducedMotion}
              onChange={snow.onChange}
              type="checkbox"
            />
            Mostrar nieve
          </label>
          {!!reducedMotion && (
            <p
              className="pl-8 font-semibold text-muted-foreground text-sm"
              id="snow-motion"
            >
              La nieve está en pausa porque tu dispositivo reduce el movimiento.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
