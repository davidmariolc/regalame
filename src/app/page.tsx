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
            src="/regalitos.svg"
            width={44}
          />
          Regalitos
        </div>
        <div className="flex items-center">
          <MusicButton />
          <HowItWorks />
        </div>
      </header>
      <GiftList />
      <footer
        className="pb-6 text-center font-semibold text-muted-foreground text-sm"
        lang="en"
      >
        Made with ♥️ by{" "}
        <a
          className="rounded-sm font-extrabold text-foreground underline decoration-foreground/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-4"
          href="https://www.linkedin.com/in/davidmariolc/"
          rel="noopener noreferrer"
          target="_blank"
          title="LinkedIn (opens in a new tab)"
        >
          davidmariolc
        </a>
      </footer>
    </div>
  );
}
