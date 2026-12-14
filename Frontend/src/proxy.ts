import { NextResponse, type NextRequest } from "next/server";

import { loginPathFor, PUBLIC_PATHS } from "@/lib/public-paths";

const AUTH_COOKIE = "access_token";

// Only checks that the auth cookie exists: the frontend can't verify the JWT, and the API checks it on every call.
export const proxy = (request: NextRequest) => {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || request.cookies.has(AUTH_COOKIE)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(
    new URL(loginPathFor(pathname, search), request.url),
  );
};

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.[^/]+$).*)"],
};
