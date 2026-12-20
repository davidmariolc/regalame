import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/nunito";
import "./globals.css";

export const metadata: Metadata = {
  description: "Esta Navidad, que adivinen menos y acierten más.",
  icons: { icon: "/regalitos.svg" },
  title: "Regalitos | Mi lista de regalos navideños",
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
