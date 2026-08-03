import { describe, it, expect, vi, afterEach } from "vitest"
import { startCleanupScheduler, stopCleanupScheduler } from "../cleanup"

describe("cleanup scheduler", () => {
  afterEach(() => {
    stopCleanupScheduler()
    vi.restoreAllMocks()
  })

  it("startCleanupScheduler registra un intervalo y es idempotente", () => {
    const setSpy = vi.spyOn(globalThis, "setInterval")
    startCleanupScheduler(60_000)
    expect(setSpy).toHaveBeenCalledTimes(1)
    // un segundo start no crea otro intervalo (guarda idempotencia)
    startCleanupScheduler(60_000)
    expect(setSpy).toHaveBeenCalledTimes(1)
  })

  it("stopCleanupScheduler limpia el intervalo y es idempotente", () => {
    const clearSpy = vi.spyOn(globalThis, "clearInterval")
    startCleanupScheduler(60_000)
    stopCleanupScheduler()
    expect(clearSpy).toHaveBeenCalledTimes(1)
    // stop sin intervalo activo no crashea
    stopCleanupScheduler()
    expect(clearSpy).toHaveBeenCalledTimes(1)
  })
})
