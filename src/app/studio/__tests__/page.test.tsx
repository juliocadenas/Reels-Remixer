// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const { searchParams } = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
}))

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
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

import StudioPage from "../page"

function lastEventSource(): MockEventSource {
  return MockEventSource.instances[MockEventSource.instances.length - 1]
}

describe("Studio page", () => {
  beforeEach(() => {
    MockEventSource.instances = []
    vi.stubGlobal("EventSource", MockEventSource)
    vi.stubGlobal("fetch", vi.fn())
    searchParams.delete("file")
    searchParams.delete("remixId")
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("muestra 'No hay video' sin el parámetro file", () => {
    render(<StudioPage />)
    expect(screen.getByText("No hay video")).toBeInTheDocument()
  })

  it("renderiza el studio con el parámetro file", () => {
    searchParams.set("file", "uploads/video.mp4")
    render(<StudioPage />)
    expect(screen.getByRole("button", { name: /remixear/i })).toBeInTheDocument()
    expect(screen.getByText("Vista previa")).toBeInTheDocument()
  })

  it("muestra error si el POST /api/remix falla", async () => {
    const user = userEvent.setup()
    searchParams.set("file", "uploads/video.mp4")
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "El video original no existe." }),
    } as Response)

    render(<StudioPage />)
    await user.click(screen.getByRole("button", { name: /remixear/i }))

    expect(await screen.findByText(/el video original no existe/i)).toBeInTheDocument()
    expect(MockEventSource.instances).toHaveLength(0)
  })

  it("completa el remix cuando el SSE emite done", async () => {
    const user = userEvent.setup()
    searchParams.set("file", "uploads/video.mp4")
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, jobId: "job-1" }),
    } as Response)

    render(<StudioPage />)
    await user.click(screen.getByRole("button", { name: /remixear/i }))

    const es = await waitFor(() => lastEventSource())
    expect(es.url).toBe("/api/jobs/job-1/stream")

    es.emit({ status: "processing", progress: 50 })
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /remixeando 50%/i })).toBeInTheDocument()
    })

    es.emit({
      status: "done",
      progress: 100,
      result: { outputFile: "remixed/out.mp4", duration: 30 },
    })

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /remixear/i })).not.toBeDisabled()
    })
    expect(es.closed).toBe(true)
    expect(screen.getByText("Publicar")).toBeInTheDocument()
  })

  it("muestra el error del job cuando el SSE emite failed", async () => {
    const user = userEvent.setup()
    searchParams.set("file", "uploads/video.mp4")
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, jobId: "job-2" }),
    } as Response)

    render(<StudioPage />)
    await user.click(screen.getByRole("button", { name: /remixear/i }))

    const es = await waitFor(() => lastEventSource())
    es.emit({ status: "failed", error: "FFmpeg: archivo corrupto" })

    expect(await screen.findByText(/ffmpeg: archivo corrupto/i)).toBeInTheDocument()
    expect(es.closed).toBe(true)
  })

  it("recupera el resultado vía /api/jobs si el SSE se corta", async () => {
    const user = userEvent.setup()
    searchParams.set("file", "uploads/video.mp4")
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, jobId: "job-3" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          job: {
            status: "done",
            result: { outputFile: "remixed/out.mp4", duration: 10 },
          },
        }),
      } as Response)

    render(<StudioPage />)
    await user.click(screen.getByRole("button", { name: /remixear/i }))

    const es = await waitFor(() => lastEventSource())
    es.fail()

    await waitFor(() => {
      expect(screen.getByText("Publicar")).toBeInTheDocument()
    })
    expect(screen.queryByText(/conexión perdida/i)).not.toBeInTheDocument()
  })

  it("muestra error de conexión si el SSE se corta y el job sigue pendiente", async () => {
    const user = userEvent.setup()
    searchParams.set("file", "uploads/video.mp4")
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, jobId: "job-4" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ job: { status: "processing", progress: 20 } }),
      } as Response)

    render(<StudioPage />)
    await user.click(screen.getByRole("button", { name: /remixear/i }))

    const es = await waitFor(() => lastEventSource())
    es.fail()

    expect(await screen.findByText(/conexión perdida/i)).toBeInTheDocument()
  })
})
