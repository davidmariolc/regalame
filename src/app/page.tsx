import Image from "next/image";
import { GiftList } from "./gift-list";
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
      <GiftList />
    </div>
  );
}
