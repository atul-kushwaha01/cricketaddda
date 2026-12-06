import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Public path patterns — accessible without login.
 * Tournaments list, tournament detail (and analytics), match detail,
 * live scores, match dashboard, and match analytics are all public.
 */
const PUBLIC_PATH_PATTERNS: RegExp[] = [
  /^\/tournaments$/,                         // Tournament list
  /^\/tournaments\/[^/]+$/,                  // Tournament detail
  /^\/tournaments\/[^/]+\/analytics(\/.*)?$/, // Tournament analytics
  /^\/matches$/,                              // Live matches list
  /^\/matches\/[^/]+\/live$/,                // Live scorecard
  /^\/matches\/[^/]+\/dashboard$/,           // Match dashboard
  /^\/matches\/[^/]+\/analytics(\/.*)?$/,    // Match analytics
  /^\/matches\/[^/]+$/,                      // Match detail (single match view)
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

export async function middleware(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname } = request.nextUrl;

  // Allow requests to auth-related pages and API routes
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/api/auth")
  ) {
    // Redirect to home if already authenticated and visiting login/register
    if (token && (pathname.startsWith("/login") || pathname.startsWith("/register"))) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  // Allow public access to tournament and match viewing pages
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Redirect to login if not authenticated
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/tournaments/:path*",
    "/matches/:path*",
    "/player/:path*",
    "/players/:path*",
    "/admin/:path*",
    "/teams/:path*",
    "/schedule/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};

