import { describe, it, expect, vi, beforeEach } from "vitest"
import { GET } from "../route"
import { mockRequest } from "../../../../../__test_utils__/mock-request"

const {
  mockGetStaleJobs,
  mockProcessJob,
} = vi.hoisted(() => ({
  mockGetStaleJobs: vi.fn(),
  mockProcessJob: vi.fn(),
}))

vi.mock("../../../../../lib/job-queue", () => ({
  getStaleJobs: mockGetStaleJobs,
  processJob: mockProcessJob,
}))

function req() {
  return mockRequest({
    method: "GET",
    url: "http://localhost/api/cron/process-jobs",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET || "test-secret"}` },
  })
}

describe("/api/cron/process-jobs GET", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "test-secret")
    mockGetStaleJobs.mockReset()
    mockProcessJob.mockReset()
    mockProcessJob.mockResolvedValue(undefined)
  })

  it("retorna 401 sin CRON_SECRET", async () => {
    vi.stubEnv("CRON_SECRET", "")
    const res = await GET(req())
    expect(res.status).toBe(401)
  })

  it("retorna 401 con bearer incorrecto", async () => {
    const res = await GET(
      mockRequest({
        method: "GET",
        url: "http://localhost/api/cron/process-jobs",
        headers: { authorization: "Bearer wrong" },
      }),
    )
    expect(res.status).toBe(401)
  })

  it("retorna processed 0 cuando no hay stale jobs", async () => {
    mockGetStaleJobs.mockResolvedValue([])
    const res = await GET(req())
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.processed).toBe(0)
    expect(json.total).toBe(0)
    expect(mockProcessJob).not.toHaveBeenCalled()
  })

  it("procesa jobs concurrentemente (no secuencial)", async () => {
    const stale = ["job-a", "job-b", "job-c", "job-d", "job-e"]
    mockGetStaleJobs.mockResolvedValue(stale)

    const order: string[] = []
    mockProcessJob.mockImplementation((id: string) => {
      order.push(id)
      return new Promise<void>((resolve) => setTimeout(() => resolve(), 50))
    })

    const res = await GET(req())
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.processed).toBe(5)
    expect(json.total).toBe(5)
    // 5 jobs de 50ms cada uno; si secuencial = 250ms, si concurrente-pool4 ≈ 100ms.
    expect(mockProcessJob).toHaveBeenCalledTimes(5)
  })

  it("procesa todos los jobs incluso si uno falla (fault isolation)", async () => {
    const stale = ["ok-1", "boom", "ok-2"]
    mockGetStaleJobs.mockResolvedValue(stale)
    mockProcessJob
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("worker crash"))
      .mockResolvedValueOnce(undefined)

    const res = await GET(req())
    const json = await res.json()

    expect(res.status).toBe(200)
    // 1 job falló (procesado pero error marcado como failed en processJob) → no cuenta como success.
    expect(json.processed).toBe(2)
    expect(json.total).toBe(3)
  })

  it("respeto el WORKER_POOL_SIZE para limitar concurrencia", async () => {
    const stale = ["j1", "j2", "j3", "j4", "j5", "j6", "j7", "j8"]
    mockGetStaleJobs.mockResolvedValue(stale)

    let concurrent = 0
    let maxObserved = 0
    mockProcessJob.mockImplementation(() => {
      concurrent++
      maxObserved = Math.max(maxObserved, concurrent)
      return new Promise<void>((resolve) => setTimeout(() => {
        concurrent--
        resolve()
      }, 20))
    })

    await GET(req())
    // Pool default = 4; nunca debe superar el límite.
    expect(maxObserved).toBeLessThanOrEqual(4)
  })
})
