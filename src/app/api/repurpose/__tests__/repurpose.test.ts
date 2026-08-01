import { describe, it, expect, vi, beforeEach } from "vitest"
import { POST } from "../route"
import { mockRequest } from "../../../../__test_utils__/mock-request"

const {
  mockGatewayComplete,
  mockGetSession,
  mockClientFindFirstOrThrow,
} = vi.hoisted(() => ({
  mockGatewayComplete: vi.fn(),
  mockGetSession: vi.fn(),
  mockClientFindFirstOrThrow: vi.fn(),
}))

vi.mock("../../../../lib/ai/gateway", () => ({
  gateway: { complete: mockGatewayComplete },
}))
vi.mock("../../../../lib/auth", () => ({
  getSession: mockGetSession,
}))
vi.mock("../../../../lib/db", () => ({
  prisma: {
    client: { findFirstOrThrow: mockClientFindFirstOrThrow },
  },
}))

describe("/api/repurpose POST", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({
      user: { id: "user-1", email: "u@agency.local" },
    })
    mockGatewayComplete.mockReset()
    mockClientFindFirstOrThrow.mockReset()
    mockClientFindFirstOrThrow.mockResolvedValue({ id: "client-1", ownerId: "user-1" })
  })

  it("requiere autenticación", async () => {
    mockGetSession.mockResolvedValue(null)
    const res = await POST(mockRequest({ body: { content: "x", platforms: ["instagram"] } }))
    expect(res.status).toBe(401)
  })

  it("retorna 400 si no hay platforms", async () => {
    const res = await POST(mockRequest({ body: { content: "x", platforms: [] } }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain("platform")
  })

  it("retorna 400 si no hay content ni sourceUrl", async () => {
    const res = await POST(mockRequest({ body: { platforms: ["instagram"] } }))
    expect(res.status).toBe(400)
  })

  it("delega a prisma.client.findFirstOrThrow si clientId dado", async () => {
    mockGatewayComplete.mockResolvedValue({ content: "copy adaptado" })
    const res = await POST(mockRequest({
      body: { content: "x", platforms: ["instagram"], clientId: "client-1" },
    }))
    expect(mockClientFindFirstOrThrow).toHaveBeenCalledWith({
      where: { id: "client-1", ownerId: "user-1" },
    })
    expect(res.status).toBe(200)
  })

  it("llama gateway.complete para cada platform con el prompt del builder", async () => {
    mockGatewayComplete.mockResolvedValue({ content: "adaptado" })
    const body = { content: "Mi primer reel", platforms: ["instagram", "tiktok"] }
    const res = await POST(mockRequest({ body }))
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.results).toHaveProperty("instagram")
    expect(json.results).toHaveProperty("tiktok")
    expect(json.sourceContent).toBe("Mi primer reel")
    // Una llamada por platform.
    expect(mockGatewayComplete).toHaveBeenCalledTimes(2)
    // El prompt incluye el content entre comillas.
    const firstCall = mockGatewayComplete.mock.calls[0][0]
    expect(firstCall.messages[1].content).toContain('"Mi primer reel"')
  })

  it("seteo strategy + format correctos por platform", async () => {
    mockGatewayComplete.mockResolvedValue({ content: "ok" })
    const res = await POST(mockRequest({
      body: { content: "x", platforms: ["linkedin", "youtube"] },
    }))
    const json = await res.json()
    const { strategy, format } = json.results.linkedin
    expect(strategy).toContain("profesional")
    expect(format).toBe("post")
    expect(json.results.youtube.format).toBe("short")
  })

  it("retorna error 500 si gateway falla", async () => {
    mockGatewayComplete.mockRejectedValue(new Error("Gateway down"))
    const res = await POST(mockRequest({ body: { content: "x", platforms: ["instagram"] } }))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe("Gateway down")
  })
})
