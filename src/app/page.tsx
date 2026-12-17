import Image from "next/image";
import { HowItWorks } from "./how-it-works";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-svh max-w-7xl flex-col px-4 sm:px-12 lg:px-20">
      <header className="flex items-center justify-between gap-2 py-5 sm:py-8">
        <div className="flex items-center gap-1 font-black text-xl tracking-tight sm:gap-2 sm:text-3xl">
          <Image
            alt=""
            className="size-8 sm:size-11"
            height={44}
            src="/regalame.svg"
            width={44}
          />
          Regálame
        </div>
        <HowItWorks />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-5 py-5 text-center">
        <h1 className="font-black text-[clamp(2rem,10.6vw,5rem)] leading-[1.02] tracking-[-0.045em]">
          Mi lista de{" "}
          <span className="block text-primary">regalos navideños</span>
        </h1>
        <p className="text-balance font-semibold text-lg sm:text-2xl">
          Esta Navidad, que adivinen menos y acierten más.
        </p>
        <Image
          alt=""
          className="mt-3 h-auto w-full max-w-[min(47rem,88svh)]"
          height={400}
          preload
          src="/navidad.svg"
          width={760}
        />
      </main>
    </div>
  );
}
