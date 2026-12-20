import Image from "next/image";
import styles from "./gift-letter.module.css";
import { GiftList } from "./gift-list";
import { HowItWorks } from "./how-it-works";
import { MusicButton } from "./music-button";

export default function Home() {
  return (
    <div className={styles.page}>
      <header className="flex items-center justify-between gap-2 py-[clamp(18px,3.4svh,36px)]">
        <div className="flex items-center gap-1 font-black text-[clamp(19px,4vw,29px)] tracking-[-0.045em]">
          <Image
            alt=""
            className="size-[1.36em]"
            height={44}
            src="/regalame.svg"
            width={44}
          />
          Regálame
        </div>
        <div className="flex items-center">
          <MusicButton />
          <HowItWorks />
        </div>
      </header>
      <GiftList />
    </div>
  );
}
