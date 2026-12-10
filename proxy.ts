import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SUPPORTED_LANGS = new Set(["en", "de", "fr", "ar", "ru"]);
const NOINDEX_PREFIXES = [
  "/account",
  "/inquiry-list",
  "/track-inquiry",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

function isStaticOrApi(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/images") ||
    pathname === "/favicon.ico" ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt"
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isStaticOrApi(pathname)) {
    return NextResponse.next();
  }

  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0]?.toLowerCase() ?? "";
  const hasUrlLocale = SUPPORTED_LANGS.has(firstSegment);
  const lang = hasUrlLocale ? firstSegment : "en";

  const strippedPath = hasUrlLocale
    ? `/${segments.slice(1).join("/")}` || "/"
    : pathname || "/";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-stokes-locale", lang);
  requestHeaders.set("x-stokes-has-locale", hasUrlLocale ? "1" : "0");
  requestHeaders.set("x-stokes-pathname", strippedPath);

  const isPrivateRoute = NOINDEX_PREFIXES.some(
    (prefix) => strippedPath === prefix || strippedPath.startsWith(`${prefix}/`)
  );

  let response: NextResponse;
  if (hasUrlLocale) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = strippedPath;
    response = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
  } else {
    response = NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set(
    "Referrer-Policy",
    strippedPath.startsWith("/track-inquiry") ? "no-referrer" : "strict-origin-when-cross-origin"
  );
  if (isPrivateRoute) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
