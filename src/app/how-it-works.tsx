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

export function HowItWorks() {
  return (
    <Dialog>
      <MotionConfig reducedMotion="user">
        <DialogTrigger asChild>
          <Button
            asChild
            className="h-11 rounded-full font-extrabold text-sm transition-colors sm:text-base sm:has-[>svg]:px-5"
            variant="secondary"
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
          Pronto podrás reunir hasta 30 regalos en este navegador y compartir
          una copia de tu lista sin crear una cuenta.
        </DialogDescription>
        <ol className="list-decimal space-y-3 pl-5 font-semibold marker:font-black marker:text-primary">
          <li>Escribe el nombre de cada regalo o pega un enlace de compra.</li>
          <li>Elige una plantilla navideña y firma la lista si quieres.</li>
          <li>Envía la copia a tu familia en imágenes PNG o en un PDF.</li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}
