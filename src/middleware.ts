import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { rateLimiters, getClientIp } from "@/lib/rate-limiter"

function matchPath(pathname: string, patterns: string[]): boolean {
  return patterns.some((p) => {
    if (p.endsWith("*")) {
      return pathname.startsWith(p.slice(0, -1))
    }
    return pathname === p || pathname.startsWith(p + "/")
  })
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Solo aplicar a rutas API
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next()
  }

  // Saltar auth routes (login, callback, etc.)
  if (
    pathname.startsWith("/api/auth/") &&
    !pathname.startsWith("/api/auth/platform/")
  ) {
    return NextResponse.next()
  }

  const ip = getClientIp(request)
  const key = `${ip}:${request.nextUrl.pathname}`

  // Seleccionar rate limiter según ruta
  let limiter = rateLimiters.default

  if (pathname.startsWith("/api/download")) {
    limiter = rateLimiters.download
  } else if (pathname.startsWith("/api/upload")) {
    limiter = rateLimiters.upload
  } else if (pathname.startsWith("/api/remix")) {
    limiter = rateLimiters.remix
  } else if (pathname.startsWith("/api/publish")) {
    limiter = rateLimiters.publish
  } else if (pathname.startsWith("/api/ai/")) {
    limiter = rateLimiters.default
  }

  const result = limiter.check(`${ip}:${request.nextUrl.pathname}`)

  const headers = new Headers()
  headers.set("X-RateLimit-Limit", String(rateLimiters.default.config.maxRequests))
  headers.set("X-RateLimit-Remaining", String(result.remaining))
  headers.set("X-RateLimit-Reset", new Date(result.resetTime).toISOString())

  if (!result.success) {
    const retryAfter = Math.ceil(result.resetIn / 1000)
    return new NextResponse(
      JSON.stringify({ 
        error: "Too Many Requests", 
        message: `Rate limit exceeded. Retry after ${result.resetIn}ms`,
        retryAfter,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil(result.resetIn / 1000)),
          ...Object.fromEntries(headers),
        },
      }
    )
  }

  const response = NextResponse.next()
  response.headers.set("X-RateLimit-Limit", String(rateLimiters.default.config.maxRequests))
  response.headers.set("X-RateLimit-Remaining", String(result.remaining))
  response.headers.set("X-RateLimit-Reset", new Date(result.resetTime).toISOString())
  return response
}

export const config = {
  matcher: [
    "/api/:path*",
  ],
}