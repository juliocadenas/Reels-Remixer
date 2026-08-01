import type { NextRequest } from "next/server"

interface MockRequestInit {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  url?: string
}

/**
 * Crea un NextRequest mock para tests de handlers de API.
 * Emula los métodos usados por los route handlers de este repo:
 * - `.json()`
 * - `.headers.get()`
 * - `.nextUrl.searchParams`
 */
export function mockRequest({
  method = "POST",
  body,
  headers = {},
  url = "http://localhost/api/test",
}: MockRequestInit = {}): NextRequest {
  const bodyStr = body !== undefined ? JSON.stringify(body) : null
  const fullHeaders = new Headers({
    "content-type": "application/json",
    "x-forwarded-for": "127.0.0.1",
    ...headers,
  })

  const parsedUrl = new URL(url)

  return {
    method,
    headers: fullHeaders,
    json: async () => (bodyStr ? JSON.parse(bodyStr) : {}),
    text: async () => bodyStr ?? "",
    nextUrl: {
      searchParams: parsedUrl.searchParams,
    },
  } as unknown as NextRequest
}
