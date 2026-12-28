import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(":", "");
  if (process.env.NODE_ENV === "production" && protocol !== "https") {
    return new NextResponse("Acesso seguro exige HTTPS.", { status: 426 });
  }

  const username = process.env.APP_USER;
  const password = process.env.APP_PASSWORD;

  if (!username || !password) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("A aplicação ainda não foi configurada. Defina APP_USER e APP_PASSWORD no servidor.", { status: 503 });
    }
    return NextResponse.next();
  }

  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Basic ")) {
    try {
      const bytes = Uint8Array.from(atob(authorization.slice(6)), character => character.charCodeAt(0));
      const decoded = new TextDecoder().decode(bytes);
      const separator = decoded.indexOf(":");
      const suppliedUser = decoded.slice(0, separator);
      const suppliedPassword = decoded.slice(separator + 1);
      if (separator > 0 && suppliedUser === username && suppliedPassword === password) {
        return NextResponse.next();
      }
    } catch {
      // Credenciais malformadas são tratadas como não autenticadas.
    }
  }

  return new NextResponse("Autenticação necessária.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="DAM ERP Fiscal", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
