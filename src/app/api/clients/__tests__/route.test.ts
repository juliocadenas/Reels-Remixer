import { describe, it, expect, vi, beforeEach } from "vitest"

// --- Mocks globales (hoisted) ---
const { prismaMock, getSessionMock } = vi.hoisted(() => ({
  prismaMock: {
    client: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
  getSessionMock: vi.fn(),
}))

vi.mock("@/lib/db", () => ({ prisma: prismaMock }))
vi.mock("@/lib/auth", () => ({ getSession: getSessionMock }))

// generateClientSlug: aislada de DB para tests deterministas
vi.mock("@/lib/client-utils", () => ({
  generateClientSlug: vi.fn(async (name: string) => `slug-${name.toLowerCase().replace(/\s+/g, "-")}`),
  slugify: vi.fn((s: string) => s.toLowerCase()),
}))

// --- Imports después de los mocks ---
import { GET, POST } from "../route"
import { mockRequest } from "@/__test_utils__/mock-request"

const SESSION_USER = { user: { id: "user-1" } }

describe("/api/clients", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("GET", () => {
    it("401 si no hay sesión", async () => {
      getSessionMock.mockResolvedValue(null)
      const res = await GET()
      expect(res.status).toBe(401)
      const body = await res.json()
      expect(body.error).toMatch(/unauthorized/i)
    })

    it("200 lista clientes del owner con brandKit parseado", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findMany.mockResolvedValue([
        {
          id: "c1",
          name: "Cliente 1",
          slug: "cliente-1",
          niche: "Fitness",
          status: "active",
          brandKit: JSON.stringify({ primary: "#fff" }),
          strategy: { id: "s1", createdAt: new Date("2026-01-01") },
          socialAccounts: [{ platform: "instagram", handle: "@foo" }],
        },
        {
          id: "c2",
          name: "Cliente 2",
          slug: "cliente-2",
          niche: null,
          status: "active",
          brandKit: null,
          strategy: null,
          socialAccounts: [],
        },
      ])

      const res = await GET()
      expect(res.status).toBe(200)
      const data = await res.json()

      expect(data.clients).toHaveLength(2)
      expect(data.clients[0]).toMatchObject({
        id: "c1",
        name: "Cliente 1",
        brandKit: { primary: "#fff" },
        hasStrategy: true,
      })
      expect(data.clients[1].brandKit).toBeNull()
      expect(data.clients[1].hasStrategy).toBe(false)
      expect(prismaMock.client.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ownerId: "user-1" },
        }),
      )
    })

    it("500 si prisma falla", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findMany.mockRejectedValue(new Error("DB down"))
      const res = await GET()
      expect(res.status).toBe(500)
    })
  })

  describe("POST", () => {
    it("401 sin sesión", async () => {
      getSessionMock.mockResolvedValue(null)
      const res = await POST(mockRequest({ body: { name: "X" } }))
      expect(res.status).toBe(401)
    })

    it("400 si falta name", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      const res = await POST(mockRequest({ body: { niche: "foo" } }))
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.error).toMatch(/invalid|string|name/i)
    })

    it("400 si name es string vacío", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      const res = await POST(mockRequest({ body: { name: "" } }))
      expect(res.status).toBe(400)
    })

    it("201 crea cliente y devuelve brandKit parseado", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.create.mockResolvedValue({
        id: "c-new",
        name: "Nuevo",
        slug: "slug-nuevo",
        niche: "Tech",
        status: "active",
        brandKit: JSON.stringify({ color: "#000" }),
        createdAt: new Date(),
      })

      const res = await POST(mockRequest({ body: { name: "Nuevo", niche: "Tech" } }))
      expect(res.status).toBe(201)
      const data = await res.json()

      expect(data.client).toMatchObject({
        id: "c-new",
        name: "Nuevo",
        brandKit: { color: "#000" },
      })
      expect(prismaMock.client.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: "Nuevo",
            niche: "Tech",
            ownerId: "user-1",
          }),
        }),
      )
    })

    it("201 sin niche ni brandKit", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.create.mockResolvedValue({
        id: "c2",
        name: "Solo Nombre",
        slug: "slug-solo-nombre",
        niche: null,
        status: "active",
        brandKit: null,
        createdAt: new Date(),
      })

      const res = await POST(mockRequest({ body: { name: "Solo Nombre" } }))
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data.client.niche).toBeNull()
      expect(data.client.brandKit).toBeNull()
    })

    it("500 si prisma.create falla", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.create.mockRejectedValue(new Error("duplicated slug"))
      const res = await POST(mockRequest({ body: { name: "X" } }))
      expect(res.status).toBe(500)
    })
  })
})
