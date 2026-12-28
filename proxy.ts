import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isPublic = path === "/" || path === "/api/auth/login" || path === "/api/auth/logout";

  if (isPublic) {
    if (path === "/" && isAuthorized(request)) {
      return NextResponse.redirect(new URL("/fretes", request.url));
    }
    return NextResponse.next();
  }

  if (isAuthorized(request)) return NextResponse.next();

  if (path.startsWith("/api/")) {
    return NextResponse.json({ error: "Sessão expirada. Entre novamente." }, { status: 401 });
  }

  const loginUrl = new URL("/", request.url);
  loginUrl.searchParams.set("next", path + request.nextUrl.search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
