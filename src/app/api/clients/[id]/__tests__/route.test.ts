import { describe, it, expect, vi, beforeEach } from "vitest"

const { prismaMock, getSessionMock } = vi.hoisted(() => ({
  prismaMock: {
    client: {
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
  getSessionMock: vi.fn(),
}))

vi.mock("@/lib/db", () => ({ prisma: prismaMock }))
vi.mock("@/lib/auth", () => ({ getSession: getSessionMock }))
vi.mock("@/lib/client-utils", () => ({
  generateClientSlug: vi.fn(async (name: string) => `slug-${name.toLowerCase().replace(/\s+/g, "-")}`),
}))

import { GET, PATCH, DELETE } from "../route"
import { mockRequest } from "@/__test_utils__/mock-request"

const SESSION_USER = { user: { id: "user-1" } }
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })

describe("/api/clients/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("GET", () => {
    it("401 sin sesión", async () => {
      getSessionMock.mockResolvedValue(null)
      const res = await GET(mockRequest({ method: "GET" }), ctx("c1"))
      expect(res.status).toBe(401)
    })

    it("404 si el cliente no pertenece al usuario", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue(null)
      const res = await GET(mockRequest({ method: "GET" }), ctx("c1"))
      expect(res.status).toBe(404)
    })

    it("200 devuelve cliente con brandKit parseado", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({
        id: "c1",
        name: "Cliente",
        slug: "cliente",
        niche: "Tech",
        status: "active",
        brandKit: JSON.stringify({ color: "#fff" }),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      const res = await GET(mockRequest({ method: "GET" }), ctx("c1"))
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.client.brandKit).toEqual({ color: "#fff" })
    })
  })

  describe("PATCH", () => {
    it("404 si no existe", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue(null)
      const res = await PATCH(
        mockRequest({ method: "PATCH", body: { name: "X" } }),
        ctx("c1"),
      )
      expect(res.status).toBe(404)
    })

    it("400 si body es inválido", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({ id: "c1", name: "Old", slug: "old" })
      // name vacío no es válido (min 1)
      const res = await PATCH(
        mockRequest({ method: "PATCH", body: { name: "" } }),
        ctx("c1"),
      )
      expect(res.status).toBe(400)
    })

    it("200 actualiza solo niche", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({ id: "c1", name: "Old", slug: "old" })
      prismaMock.client.update.mockResolvedValue({
        id: "c1",
        name: "Old",
        slug: "old",
        niche: "New Niche",
        status: "active",
        brandKit: null,
      })

      const res = await PATCH(
        mockRequest({ method: "PATCH", body: { niche: "New Niche" } }),
        ctx("c1"),
      )
      expect(res.status).toBe(200)
      expect(prismaMock.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "c1" },
          data: expect.objectContaining({ niche: "New Niche" }),
        }),
      )
    })

    it("200 actualiza status a archived (soft delete)", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({ id: "c1", name: "X", slug: "x" })
      prismaMock.client.update.mockResolvedValue({
        id: "c1",
        name: "X",
        slug: "x",
        niche: null,
        status: "archived",
        brandKit: null,
      })

      const res = await PATCH(
        mockRequest({ method: "PATCH", body: { status: "archived" } }),
        ctx("c1"),
      )
      expect(res.status).toBe(200)
      expect(prismaMock.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: "archived" }),
        }),
      )
    })

    it("cambia slug cuando cambia name", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({ id: "c1", name: "Old", slug: "old" })
      prismaMock.client.update.mockResolvedValue({
        id: "c1",
        name: "New Name",
        slug: "slug-new-name",
        niche: null,
        status: "active",
        brandKit: null,
      })

      const res = await PATCH(
        mockRequest({ method: "PATCH", body: { name: "New Name" } }),
        ctx("c1"),
      )
      expect(res.status).toBe(200)
      expect(prismaMock.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: "New Name",
            slug: "slug-new-name",
          }),
        }),
      )
    })
  })

  describe("DELETE", () => {
    it("404 si no existe", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue(null)
      const res = await DELETE(mockRequest({ method: "DELETE" }), ctx("c1"))
      expect(res.status).toBe(404)
    })

    it("soft delete por defecto (status=archived)", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({ id: "c1" })
      prismaMock.client.update.mockResolvedValue({ id: "c1" })

      const res = await DELETE(mockRequest({ method: "DELETE", url: "http://localhost/api/clients/c1" }), ctx("c1"))
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.hard).toBe(false)
      expect(prismaMock.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: "archived" }),
        }),
      )
      expect(prismaMock.client.delete).not.toHaveBeenCalled()
    })

    it("hard delete con ?hard=1", async () => {
      getSessionMock.mockResolvedValue(SESSION_USER)
      prismaMock.client.findFirst.mockResolvedValue({ id: "c1" })
      prismaMock.client.delete.mockResolvedValue({ id: "c1" })

      const res = await DELETE(
        mockRequest({ method: "DELETE", url: "http://localhost/api/clients/c1?hard=1" }),
        ctx("c1"),
      )
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.hard).toBe(true)
      expect(prismaMock.client.delete).toHaveBeenCalledWith({ where: { id: "c1" } })
    })
  })
})
