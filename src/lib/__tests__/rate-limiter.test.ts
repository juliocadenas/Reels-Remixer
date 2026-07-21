import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { RateLimiter, rateLimiters, getClientIp } from "../rate-limiter"

describe("RateLimiter", () => {
  let limiter: RateLimiter

  beforeEach(() => {
    limiter = new RateLimiter({ windowMs: 1000, maxRequests: 3 })
    vi.useFakeTimers()
  })

  afterEach(() => {
    limiter.stopCleanup()
    limiter.resetAll()
    vi.useRealTimers()
  })

  it("permite requests hasta el límite", () => {
    const r1 = limiter.check("test-ip")
    expect(r1.success).toBe(true)
    expect(r1.remaining).toBe(2)

    const r2 = limiter.check("test-ip")
    expect(r2.success).toBe(true)
    expect(r2.remaining).toBe(1)

    const r3 = limiter.check("test-ip")
    expect(r3.success).toBe(true)
    expect(r3.remaining).toBe(0)
  })

  it("bloquea requests que exceden el límite", () => {
    limiter.check("test-ip") // 1
    limiter.check("test-ip") // 2
    limiter.check("test-ip") // 3

    const r4 = limiter.check("test-ip")
    expect(r4.success).toBe(false)
    expect(r4.remaining).toBe(0)
  })

  it("reinicia después de la ventana de tiempo", () => {
    limiter.check("test-ip") // 1
    limiter.check("test-ip") // 2
    limiter.check("test-ip") // 3

    const r4 = limiter.check("test-ip")
    expect(r4.success).toBe(false)

    // Avanzar el tiempo más allá de la ventana
    vi.advanceTimersByTime(1001)

    const r5 = limiter.check("test-ip")
    expect(r5.success).toBe(true)
    expect(r5.remaining).toBe(2)
  })

  it("maneja múltiples IPs de forma independiente", () => {
    const r1 = limiter.check("ip-1")
    expect(r1.success).toBe(true)

    const r2 = limiter.check("ip-2")
    expect(r2.success).toBe(true)

    const r3 = limiter.check("ip-3")
    expect(r3.success).toBe(true)

    // Solo ip-1 debería estar cerca del límite
    limiter.check("ip-1") // 2
    limiter.check("ip-1") // 3

    const r4 = limiter.check("ip-1")
    expect(r4.success).toBe(false)

    // ip-2 e ip-3 todavía tienen requests
    const r5 = limiter.check("ip-2")
    expect(r5.success).toBe(true)
    expect(r5.remaining).toBe(1)
  })

  it("reset() reinicia una IP específica", () => {
    limiter.check("test-ip")
    limiter.check("test-ip")
    limiter.check("test-ip")

    expect(limiter.check("test-ip").success).toBe(false)

    limiter.reset("test-ip")

    const r = limiter.check("test-ip")
    expect(r.success).toBe(true)
    expect(r.remaining).toBe(2)
  })

  it("resetAll() reinicia todas las IPs", () => {
    limiter.check("ip-a")
    limiter.check("ip-a")
    limiter.check("ip-a")
    limiter.check("ip-b")
    limiter.check("ip-b")
    limiter.check("ip-b")

    limiter.resetAll()

    expect(limiter.check("ip-a").success).toBe(true)
    expect(limiter.check("ip-b").success).toBe(true)
  })

  it("cleanup elimina entradas expiradas", () => {
    limiter.check("test-ip")
    limiter.check("test-ip")
    limiter.check("test-ip")

    expect(limiter.check("test-ip").success).toBe(false)

    vi.advanceTimersByTime(1001)

    // cleanup manual
    // @ts-expect-error - acceder a método privado para test
    limiter.cleanup()

    // Después del cleanup, debería aceptar requests de nuevo
    const r = limiter.check("test-ip")
    expect(r.success).toBe(true)
    expect(r.remaining).toBe(2)
  })

  it("startCleanup y stopCleanup funcionan", () => {
    limiter.startCleanup(100)
    limiter.stopCleanup()
    // No debería lanzar error al detener dos veces
    limiter.stopCleanup()
  })

  it("reporta resetIn correctamente", () => {
    const r1 = limiter.check("test-ip")
    expect(r1.resetIn).toBeGreaterThan(0)
    expect(r1.resetIn).toBeLessThanOrEqual(1000)
  })
})

describe("rateLimiters pre-configurados", () => {
  it("tiene límites sensatos para download", () => {
    expect(rateLimiters.download.config.maxRequests).toBe(10)
    expect(rateLimiters.download.config.windowMs).toBe(60_000)
  })

  it("tiene límites sensatos para upload", () => {
    expect(rateLimiters.upload.config.maxRequests).toBe(5)
    expect(rateLimiters.upload.config.windowMs).toBe(60_000)
  })

  it("tiene límites sensatos para remix", () => {
    expect(rateLimiters.remix.config.maxRequests).toBe(5)
    expect(rateLimiters.remix.config.windowMs).toBe(60_000)
  })

  it("tiene límites sensatos para publish", () => {
    expect(rateLimiters.publish.config.maxRequests).toBe(10)
    expect(rateLimiters.publish.config.windowMs).toBe(60_000)
  })

  it("tiene límites generosos para default (rutas livianas)", () => {
    expect(rateLimiters.default.config.maxRequests).toBe(60)
    expect(rateLimiters.default.config.windowMs).toBe(60_000)
  })
})

describe("getClientIp", () => {
  it("extrae IP de x-forwarded-for", () => {
    const request = {
      headers: new Headers({ "x-forwarded-for": "192.168.1.1, 10.0.0.1" }),
    }
    expect(getClientIp(request)).toBe("192.168.1.1")
  })

  it("usa x-real-ip como fallback", () => {
    const request = {
      headers: new Headers({ "x-real-ip": "10.0.0.1" }),
    }
    expect(getClientIp(request)).toBe("10.0.0.1")
  })

  it("devuelve 127.0.0.1 si no hay headers", () => {
    const request = {
      headers: new Headers(),
    }
    expect(getClientIp(request)).toBe("127.0.0.1")
  })
})
