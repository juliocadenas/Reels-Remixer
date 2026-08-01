import { describe, it, expect, vi, beforeEach } from "vitest"
import { POST } from "../route"
import { mockRequest } from "../../../../__test_utils__/mock-request"

const { mockPublish, mockSocialCreate, mockRemixUpdate, mockGetSession, mockFindUnique } = vi.hoisted(() => ({
  mockPublish: vi.fn(),
  mockSocialCreate: vi.fn().mockResolvedValue({ count: 2 }),
  mockRemixUpdate: vi.fn().mockResolvedValue({}),
  mockGetSession: vi.fn(),
  mockFindUnique: vi.fn().mockResolvedValue({ platformTokens: null }),
}))

vi.mock("../../../../lib/publisher", () => ({
  publishVideo: mockPublish,
}))
vi.mock("../../../../lib/auth", () => ({
  getSession: mockGetSession,
}))
vi.mock("../../../../lib/db", () => ({
  prisma: {
    user: { findUnique: mockFindUnique },
    socialPost: { createMany: mockSocialCreate },
    remix: { update: mockRemixUpdate },
  },
}))

describe("/api/publish POST", () => {
  const body = {
    remixId: "remix-123",
    videoPath: "storage/remixed/output.mp4",
    copy: "¡Nuevo video viral! 🔥",
    platforms: ["instagram", "tiktok"],
  }

  const mockResults = {
    results: [
      { platform: "instagram", status: "published", postUrl: "https://instagram.com/p/xyz", error: null },
      { platform: "tiktok", status: "published", postUrl: "https://tiktok.com/@u/video/xyz", error: null },
    ],
  }

  beforeEach(() => {
    mockPublish.mockResolvedValue(mockResults)
    mockGetSession.mockResolvedValue({
      user: { id: "user-123", email: "u@agency.local" },
    } as never)
    mockSocialCreate.mockClear()
    mockRemixUpdate.mockClear()
  })

  it("requiere autenticación", async () => {
    mockGetSession.mockResolvedValue(null)
    const res = await POST(mockRequest({ body }))
    expect(res.status).toBe(401)
  })

  it("retorna 400 si faltan campos requeridos", async () => {
    const res = await POST(mockRequest({ body: { videoPath: "x.mp4" } }))
    expect(res.status).toBe(400)
  })

  it("publica en todas las plataformas y guarda posts + status published", async () => {
    const res = await POST(mockRequest({ body }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.results).toHaveLength(2)
    expect(mockPublish).toHaveBeenCalledWith(
      expect.objectContaining({ copy: body.copy, platforms: ["instagram", "tiktok"] }),
    )
    expect(mockSocialCreate).toHaveBeenCalled()
    expect(mockRemixUpdate).toHaveBeenCalledWith({
      where: { id: "remix-123" },
      data: { status: "published" },
    })
  })

  it("marca status 'partially_published' si solo una plataforma publica", async () => {
    mockPublish.mockResolvedValue({
      results: [
        { platform: "instagram", status: "published", postUrl: "url1", error: null },
        { platform: "tiktok", status: "error", postUrl: null, error: "Auth failed" },
      ],
    })
    const res = await POST(mockRequest({ body }))
    expect(res.status).toBe(200)
    expect(mockRemixUpdate).toHaveBeenCalledWith({
      where: { id: "remix-123" },
      data: { status: "partially_published" },
    })
  })

  it("marca status 'draft' si todo falla", async () => {
    mockPublish.mockResolvedValue({
      results: [
        { platform: "instagram", status: "error", postUrl: null, error: "Token inválido" },
      ],
    })
    const res = await POST(mockRequest({ body }))
    expect(res.status).toBe(200)
    expect(mockRemixUpdate).toHaveBeenCalledWith({
      where: { id: "remix-123" },
      data: { status: "draft" },
    })
  })
})
