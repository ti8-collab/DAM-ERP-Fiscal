import type { Metadata } from "next";
import "./globals.css";
import SessionGuard from "@/components/SessionGuard";

export const metadata: Metadata = {
  title: "WEBLER | Central de Operações",
  description: "Plataforma corporativa de operações e acompanhamento logístico.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><SessionGuard />{children}</body></html>;
}
