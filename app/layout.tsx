import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DΛM ERP Fiscal | Gestão de Fretes",
  description: "Painel corporativo de acompanhamento e gestão de fretes.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
