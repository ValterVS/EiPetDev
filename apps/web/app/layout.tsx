import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./motion.css";

export const metadata: Metadata = {
  title: "Simulador • EiPetDev",
  description: "Laboratório local de interações com o mascote EiPet.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
