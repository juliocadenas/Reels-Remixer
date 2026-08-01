import { describe, it, expect, vi, beforeEach } from "vitest"
import { POST } from "../route"
import { mockRequest } from "../../../../__test_utils__/mock-request"

const { mockGetSession, mockEnqueue } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockEnqueue: vi.fn().mockResolvedValue("job-abc123"),
}))

vi.mock("../../../../lib/auth", () => ({
  getSession: mockGetSession,
}))
vi.mock("../../../../lib/job-queue", () => ({
  enqueueJob: mockEnqueue,
}))

describe("/api/remix POST", () => {
  const body = {
    inputFile: "video-input.mp4",
    watermarkFile: null,
    reactionFile: null,
    aspectRatio: "9:16",
    trimEnd: 30,
  }

  beforeEach(() => {
    mockGetSession.mockResolvedValue({
      user: { id: "user-123", email: "u@agency.local" },
    } as never)
    mockEnqueue.mockClear()
  })

  it("requiere autenticación", async () => {
    mockGetSession.mockResolvedValue(null)
    const res = await POST(mockRequest({ body }))
    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.error).toContain("Inicia sesión")
  })

  it("retorna 400 si schema falla", async () => {
    const res = await POST(mockRequest({ body: { inputFile: "" } }))
    expect(res.status).toBe(400)
  })

  it("encola el job con las opciones correctas", async () => {
    const res = await POST(mockRequest({ body }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.jobId).toBe("job-abc123")
    expect(mockEnqueue).toHaveBeenCalledWith(
      "remix",
      "user-123",
      expect.objectContaining({
        options: expect.objectContaining({ aspectRatio: "9:16", trimEnd: 30 }),
      }),
    )
  })
})
