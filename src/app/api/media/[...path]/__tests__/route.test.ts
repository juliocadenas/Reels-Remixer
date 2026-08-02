import { describe, it, expect, vi, beforeEach } from "vitest"
import { Readable } from "stream"
import { GET } from "../route"
import { mockRequest } from "../../../../../__test_utils__/mock-request"

const { mockGetSession, mockExists, mockStat, mockCreateReadStream } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockExists: vi.fn(),
  mockStat: vi.fn(),
  mockCreateReadStream: vi.fn(),
}))

vi.mock("../../../../../lib/auth", () => ({
  getSession: mockGetSession,
}))
vi.mock("fs", () => ({
  existsSync: mockExists,
  statSync: mockStat,
  createReadStream: mockCreateReadStream,
}))

function streamOf(chunks: Buffer[]) {
  return Readable.from(chunks)
}

function ctx(path: string[]) {
  return { params: Promise.resolve({ path }) }
}

describe("/api/media GET", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({
      user: { id: "user-1", email: "u@agency.local" },
    } as never)
    mockExists.mockReturnValue(true)
    mockStat.mockReturnValue({ size: 1000 })
    mockCreateReadStream.mockImplementation(() => streamOf([Buffer.from("data")]))
  })

  it("retorna 401 sin sesión (regresión de auth)", async () => {
    mockGetSession.mockResolvedValue(null)
    const res = await GET(mockRequest({ method: "GET" }), ctx(["uploads", "v.mp4"]))
    expect(res.status).toBe(401)
    expect(mockExists).not.toHaveBeenCalled()
  })

  it("bloquea path traversal (400)", async () => {
    const res = await GET(mockRequest({ method: "GET" }), ctx(["..", "..", "etc", "passwd"]))
    expect(res.status).toBe(400)
  })

  it("retorna 404 si el archivo no existe", async () => {
    mockExists.mockReturnValue(false)
    const res = await GET(mockRequest({ method: "GET" }), ctx(["uploads", "missing.mp4"]))
    expect(res.status).toBe(404)
  })

  it("sirve archivo completo (200) con sesión válida", async () => {
    const res = await GET(mockRequest({ method: "GET" }), ctx(["uploads", "v.mp4"]))
    expect(res.status).toBe(200)
    expect(res.headers.get("Accept-Ranges")).toBe("bytes")
    expect(mockCreateReadStream).toHaveBeenCalledWith(
      expect.stringContaining("v.mp4"),
    )
  })

  it("sirve partial content (206) con header Range", async () => {
    const res = await GET(
      mockRequest({ method: "GET", headers: { range: "bytes=0-99" } }),
      ctx(["uploads", "v.mp4"]),
    )
    expect(res.status).toBe(206)
    expect(res.headers.get("Content-Range")).toBe("bytes 0-99/1000")
    expect(res.headers.get("Content-Length")).toBe("100")
  })

  it("retorna 416 para range fuera de rango", async () => {
    const res = await GET(
      mockRequest({ method: "GET", headers: { range: "bytes=2000-3000" } }),
      ctx(["uploads", "v.mp4"]),
    )
    expect(res.status).toBe(416)
    expect(res.headers.get("Content-Range")).toBe("bytes */1000")
  })

  it("soporta suffix range (últimos N bytes)", async () => {
    const res = await GET(
      mockRequest({ method: "GET", headers: { range: "bytes=-100" } }),
      ctx(["uploads", "v.mp4"]),
    )
    expect(res.status).toBe(206)
    expect(res.headers.get("Content-Range")).toBe("bytes 900-999/1000")
  })
})
