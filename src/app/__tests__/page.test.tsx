// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, waitFor, act } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

vi.setConfig({ testTimeout: 15000 })

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

vi.mock("../../components/theme-provider", () => ({
  useTheme: () => ({ theme: "dark", toggleTheme: vi.fn() }),
}))

vi.mock("../../lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}))

class MockEventSource {
  static instances: MockEventSource[] = []
  url: string
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: (() => void) | null = null
  closed = false

  constructor(url: string) {
    this.url = url
    MockEventSource.instances.push(this)
  }
  close() {
    this.closed = true
  }
  emit(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent)
  }
  fail() {
    this.onerror?.()
  }
}

import HomePage from "../page"

function lastEventSource(): MockEventSource {
  return MockEventSource.instances[MockEventSource.instances.length - 1]
}

describe("Home page download", () => {
  beforeEach(() => {
    MockEventSource.instances = []
    vi.stubGlobal("EventSource", MockEventSource)
    vi.stubGlobal("fetch", vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  async function startDownload(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByPlaceholderText(/pega el link/i), "https://instagram.com/reel/abc123")
    await user.click(screen.getByRole("button", { name: /descargar/i }))
  }

  it("muestra el progreso vía SSE y el resultado al completar", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, async: true, jobId: "job-1", remixId: "remix-1" }),
    } as Response)

    render(<HomePage />)
    await startDownload(user)

    const es = await waitFor(() => lastEventSource())
    expect(es.url).toBe("/api/jobs/job-1/stream")

    act(() => {
      es.emit({ status: "processing", progress: { percent: 42, stage: "downloading", message: "Descargando: 42.3%" } })
    })
    expect(await screen.findByText(/descargando: 42\.3%/i)).toBeInTheDocument()
    expect(screen.getByText("42%")).toBeInTheDocument()

    act(() => {
      es.emit({
        status: "done",
        progress: 100,
        result: {
          filePath: "uploads/video.mp4",
          meta: { platform: "instagram", videoId: "abc123", title: "Mi reel de prueba", author: "Autor" },
        },
      })
    })

    expect(await screen.findByText(/mi reel de prueba/i)).toBeInTheDocument()
    expect(es.closed).toBe(true)
    expect(screen.getByRole("button", { name: /descargar/i })).toBeEnabled()
  })

  it("muestra el error cuando el job falla", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, async: true, jobId: "job-2", remixId: "remix-2" }),
    } as Response)

    render(<HomePage />)
    await startDownload(user)

    const es = await waitFor(() => lastEventSource())
    act(() => {
      es.emit({ status: "failed", error: "URL no soportada" })
    })

    expect(await screen.findByText(/url no soportada/i)).toBeInTheDocument()
    expect(es.closed).toBe(true)
  })

  it("muestra error si el POST falla", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Too many downloads" }),
    } as Response)

    render(<HomePage />)
    await startDownload(user)

    expect(await screen.findByText(/too many downloads/i)).toBeInTheDocument()
    expect(MockEventSource.instances).toHaveLength(0)
  })

  it("usa el resultado síncrono cuando no hay job (modo anónimo)", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        filePath: "uploads/video.mp4",
        meta: { platform: "tiktok", videoId: "123", title: "TikTok anónimo" },
      }),
    } as Response)

    render(<HomePage />)
    await startDownload(user)

    expect(await screen.findByText(/tiktok anónimo/i)).toBeInTheDocument()
    expect(MockEventSource.instances).toHaveLength(0)
  })

  it("recupera el resultado vía /api/jobs si el SSE se corta", async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, async: true, jobId: "job-3", remixId: "remix-3" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          job: {
            status: "done",
            result: { filePath: "uploads/video.mp4", meta: { platform: "youtube", videoId: "x", title: "Video recuperado" } },
          },
        }),
      } as Response)

    render(<HomePage />)
    await startDownload(user)

    const es = await waitFor(() => lastEventSource())
    act(() => {
      es.fail()
    })

    expect(await screen.findByText(/video recuperado/i)).toBeInTheDocument()
  })
})
