import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/nunito";
import "./globals.css";

const title = "Regalitos | Mi lista de regalos navideños";
const description =
  "Crea tu lista de regalos y compártela con tu familia y amigos. Esta Navidad, que adivinen menos y acierten más.";
const image = {
  alt: "Regalitos. Tu lista de regalos para Navidad en una carta con un sello de Papá Noel.",
  height: 630,
  type: "image/png",
  url: "/og-regalitos.png",
  width: 1200,
};

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  description,
  icons: { icon: "/regalitos.svg" },
  metadataBase: new URL("https://regalitos.davidmariolc.dev"),
  openGraph: {
    description,
    images: [image],
    locale: "es_PE",
    siteName: "Regalitos",
    title,
    type: "website",
    url: "/",
  },
  title,
  twitter: {
    card: "summary_large_image",
    description,
    images: [image],
    title,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
