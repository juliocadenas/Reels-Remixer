import { NextRequest, NextResponse } from "next/server"
import { rateLimiters, getClientIp } from "@/lib/rate-limiter"

// Nota: No usamos setInterval aquí porque middleware corre en Edge Runtime
// (V8 isolates) donde setInterval no está disponible. El Map del rate limiter
// es liviano — las entradas expiradas se limpian al ser accedidas en check().

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Solo aplicar a rutas /api/
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next()
  }

  const ip = getClientIp(request)
  const limiter = selectLimiter(pathname)
  const result = limiter.check(ip)

  // Construir headers de rate limiting
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(limiter.config.maxRequests),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetTime / 1000)),
  }

  if (!result.success) {
    headers["Retry-After"] = String(Math.ceil(result.resetIn / 1000))

    return NextResponse.json(
      {
        error: "Demasiadas solicitudes. Intenta de nuevo en un momento.",
        retryAfter: Math.ceil(result.resetIn / 1000),
      },
      {
        status: 429,
        headers,
      }
    )
  }

  const response = NextResponse.next()
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value)
  }

  return response
}

function selectLimiter(pathname: string): (typeof rateLimiters)[keyof typeof rateLimiters] {
  if (pathname.startsWith("/api/download")) return rateLimiters.download
  if (pathname.startsWith("/api/upload")) return rateLimiters.upload
  if (pathname.startsWith("/api/remix")) return rateLimiters.remix
  if (pathname.startsWith("/api/publish")) return rateLimiters.publish
  if (pathname.startsWith("/api/ai")) return rateLimiters.default
  return rateLimiters.default
}

export const config = {
  matcher: "/api/:path*",
}
