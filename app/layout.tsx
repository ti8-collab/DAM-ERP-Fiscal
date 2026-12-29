import type { Metadata } from "next";
import "./globals.css";
import SessionGuard from "@/components/SessionGuard";

export const metadata: Metadata = {
  title: "DΛM ERP Fiscal | Gestão de Fretes",
  description: "Painel corporativo de acompanhamento e gestão de fretes.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><SessionGuard />{children}</body></html>;
}
