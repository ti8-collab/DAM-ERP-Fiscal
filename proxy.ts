import { NextRequest, NextResponse } from "next/server";
import { hasValidSession } from "@/lib/auth";

export function proxy(request: NextRequest) {
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(":", "");
  if (process.env.NODE_ENV === "production" && protocol !== "https") {
    return new NextResponse("Acesso seguro exige HTTPS.", { status: 426 });
  }

  const path = request.nextUrl.pathname;
  if (path === "/" || path === "/api/auth/login" || path === "/api/auth/logout") {
    if (path === "/" && hasValidSession(request)) {
      return NextResponse.redirect(new URL("/fretes", request.url));
    }
    return NextResponse.next();
  }

  if (hasValidSession(request)) return NextResponse.next();

  const loginUrl = new URL("/", request.url);
  loginUrl.searchParams.set("next", path.startsWith("/api/") ? "/fretes" : path);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
