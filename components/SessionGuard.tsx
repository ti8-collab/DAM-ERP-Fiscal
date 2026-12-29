"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function SessionGuard() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === "/" || pathname.startsWith("/login")) return;
    let stopped = false;
    let redirecting = false;
    const checkSession = async () => {
      if (stopped || redirecting) return;
      try {
        const response = await fetch("/api/account/password", { cache: "no-store" });
        if (response.status === 401 || response.status === 403) {
          redirecting = true;
          window.location.replace("/");
        }
      } catch {
        // Falhas temporárias de rede não encerram uma sessão válida.
      }
    };
    void checkSession();
    const interval = window.setInterval(() => void checkSession(), 3000);
    return () => { stopped = true; window.clearInterval(interval); };
  }, [pathname]);
  return null;
}
