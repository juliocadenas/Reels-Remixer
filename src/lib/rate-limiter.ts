/**
 * In-memory sliding window rate limiter.
 * Adecuado para despliegues single-instance (SQLite).
 * Para escalar horizontalmente, reemplazar con Redis (Upstash, etc.).
 */

export interface RateLimitConfig {
  /** Ventana de tiempo en milisegundos */
  windowMs: number
  /** Máximo de requests permitidos por ventana */
  maxRequests: number
}

interface RateLimitEntry {
  count: number
  resetTime: number
}

export interface RateLimitResult {
  success: boolean
  remaining: number
  resetTime: number
  /** Milisegundos hasta que se reinicia la ventana */
  resetIn: number
}

export class RateLimiter {
  private store = new Map<string, RateLimitEntry>()
  private cleanupInterval: ReturnType<typeof setInterval> | null = null
  readonly config: RateLimitConfig

  constructor(config: RateLimitConfig) {
    this.config = config
  }

  /**
   * Verifica si una key (IP, userId, etc.) puede hacer un request.
   */
  check(key: string): RateLimitResult {
    const now = Date.now()
    const entry = this.store.get(key)

    if (!entry || now > entry.resetTime) {
      this.store.set(key, { count: 1, resetTime: now + this.config.windowMs })
      return {
        success: true,
        remaining: this.config.maxRequests - 1,
        resetTime: now + this.config.windowMs,
        resetIn: this.config.windowMs,
      }
    }

    if (entry.count >= this.config.maxRequests) {
      return {
        success: false,
        remaining: 0,
        resetTime: entry.resetTime,
        resetIn: entry.resetTime - now,
      }
    }

    entry.count++
    return {
      success: true,
      remaining: this.config.maxRequests - entry.count,
      resetTime: entry.resetTime,
      resetIn: entry.resetTime - now,
    }
  }

  /**
   * Reinicia el limiter para una key específica.
   * Útil para tests o resets manuales.
   */
  reset(key: string): void {
    this.store.delete(key)
  }

  /**
   * Reinicia completamente el limiter.
   */
  resetAll(): void {
    this.store.clear()
  }

  /**
   * Inicia la limpieza periódica de entradas expiradas.
   * @param intervalMs Intervalo de limpieza (default: 5 minutos)
   */
  startCleanup(intervalMs = 300_000): void {
    if (this.cleanupInterval) return
    this.cleanupInterval = setInterval(() => this.cleanup(), intervalMs)
    // Permitir que Node.js no mantenga el proceso vivo solo por este intervalo
    if (this.cleanupInterval && typeof this.cleanupInterval === "object" && "unref" in this.cleanupInterval) {
      this.cleanupInterval.unref()
    }
  }

  /**
   * Detiene la limpieza periódica.
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
      this.cleanupInterval = null
    }
  }

  private cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetTime) {
        this.store.delete(key)
      }
    }
  }
}

/**
 * Rate limiters pre-configurados para cada tipo de ruta.
 * Ajusta los límites según necesidad.
 */
export const rateLimiters = {
  /** Descargas: pesadas en ancho de banda */
  download: new RateLimiter({ windowMs: 60_000, maxRequests: 10 }),
  /** Subidas de archivos: consumo de almacenamiento */
  upload: new RateLimiter({ windowMs: 60_000, maxRequests: 5 }),
  /** Remixes: uso intensivo de CPU (FFmpeg) */
  remix: new RateLimiter({ windowMs: 60_000, maxRequests: 5 }),
  /** Publicación en redes: llamadas externas */
  publish: new RateLimiter({ windowMs: 60_000, maxRequests: 10 }),
  /** Rutas livianas: copy, history, etc. */
  default: new RateLimiter({ windowMs: 60_000, maxRequests: 60 }),
}

/**
 * Obtiene la IP del cliente desde los headers de la request.
 */
export function getClientIp(request: { headers: Headers }): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1"
  )
}
