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
import { giftLimit } from "./use-gift-list";

export function HowItWorks() {
  return (
    <Dialog>
      <MotionConfig reducedMotion="user">
        <DialogTrigger asChild>
          <Button
            asChild
            className="h-11 rounded-full font-extrabold text-[clamp(13px,2.1vw,16px)] transition-colors hover:bg-transparent has-[>svg]:px-0"
            variant="ghost"
          >
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
            >
              <CircleHelp aria-hidden="true" />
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
      </DialogContent>
    </Dialog>
  );
}
