import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/session";

const PUBLIC_API_PATHS = new Set([
  "/api/health",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/platform/branding",
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
  "/api/admin/impersonation/exit",
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminApi = pathname.startsWith("/api/admin/");
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isPublicMenuPage = pathname === "/cardapio" || pathname.startsWith("/cardapio/");
  const isPublicMenuEvents =
    pathname.startsWith("/api/cardapio/") &&
    (pathname.endsWith("/events") || pathname.endsWith("/track"));
  const isPublicWebhook = pathname.startsWith("/api/webhooks/evolution");
  const isPublicShortLink = pathname.startsWith("/r/");

  if (isAdminApi) {
    if (PUBLIC_API_PATHS.has(pathname)) {
      return NextResponse.next();
    }

    const adminSession = await verifySessionToken(
      request.cookies.get(ADMIN_SESSION_COOKIE)?.value,
    );
    if (
      !adminSession ||
      adminSession.surface !== "admin" ||
      adminSession.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json(
        {
          error: "Acesso restrito ao administrador master.",
          code: "ADMIN_UNAUTHORIZED",
        },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  if (isAdminPage) {
    if (pathname === "/admin/login") {
      return NextResponse.next();
    }

    const adminSession = await verifySessionToken(
      request.cookies.get(ADMIN_SESSION_COOKIE)?.value,
    );
    if (
      !adminSession ||
      adminSession.surface !== "admin" ||
      adminSession.role !== "SUPER_ADMIN"
    ) {
      const loginUrl = new URL("/admin/login", request.url);
      if (pathname !== "/admin") {
        loginUrl.searchParams.set("next", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (isPublicMenuPage || isPublicShortLink) {
    return NextResponse.next();
  }

  if (isPublicWebhook) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api")) {
    if (PUBLIC_API_PATHS.has(pathname) || isPublicMenuEvents) {
      return NextResponse.next();
    }

    const session = await verifySessionToken(
      request.cookies.get(SESSION_COOKIE)?.value,
    );
    if (!session || session.surface === "admin") {
      return NextResponse.json(
        { error: "Sua sessão expirou. Entre novamente.", code: "UNAUTHORIZED" },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  if (pathname === "/login") {
    return NextResponse.next();
  }

  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );
  if (!session || session.surface === "admin") {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|socket.io|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
