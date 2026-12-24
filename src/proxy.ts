import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname === "/login" || pathname === "/recruiter-login") {
    return NextResponse.next()
  }

  const token = await getToken({ req: request })

  if (!token) {
    const loginPath = pathname.startsWith("/recruiter") ? "/recruiter-login" : "/login"
    return NextResponse.redirect(new URL(loginPath, request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|jpg|jpeg|webp|css|js)$).*)",
  ],
}
