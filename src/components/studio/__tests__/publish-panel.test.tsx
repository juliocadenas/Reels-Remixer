// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PublishPanel } from "../publish-panel"

function renderPanel(overrides = {}) {
  const props = {
    hasResult: true,
    platforms: [] as string[],
    onChangePlatforms: vi.fn(),
    publishing: false,
    onPublish: vi.fn(),
    results: null,
    ...overrides,
  }
  render(<PublishPanel {...props} />)
  return props
}

describe("PublishPanel", () => {
  it("no renderiza si no hay resultado de remix", () => {
    renderPanel({ hasResult: false })
    expect(screen.queryByText("Publicar")).not.toBeInTheDocument()
  })

  it("muestra las 4 plataformas incluyendo LinkedIn", () => {
    renderPanel()
    expect(screen.getByRole("button", { name: /instagram/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /tiktok/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /youtube/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /linkedin/i })).toBeInTheDocument()
  })

  it("agrega plataforma al hacer clic", async () => {
    const user = userEvent.setup()
    const props = renderPanel()
    await user.click(screen.getByRole("button", { name: /instagram/i }))
    expect(props.onChangePlatforms).toHaveBeenCalledWith(["instagram"])
  })

  it("quita plataforma si ya está seleccionada", async () => {
    const user = userEvent.setup()
    const props = renderPanel({ platforms: ["instagram", "linkedin"] })
    await user.click(screen.getByRole("button", { name: /linkedin/i }))
    expect(props.onChangePlatforms).toHaveBeenCalledWith(["instagram"])
  })

  it("deshabilita el botón de publicar sin plataformas", () => {
    renderPanel({ platforms: [] })
    expect(screen.getByRole("button", { name: /publicar en 0 plataformas/i })).toBeDisabled()
  })

  it("deshabilita el botón de publicar mientras publica", () => {
    renderPanel({ platforms: ["instagram"], publishing: true })
    expect(screen.getByRole("button", { name: /publicando/i })).toBeDisabled()
  })

  it("llama a onPublish con el label correcto", async () => {
    const user = userEvent.setup()
    const props = renderPanel({ platforms: ["tiktok"] })
    await user.click(screen.getByRole("button", { name: /publicar en 1 plataforma/i }))
    expect(props.onPublish).toHaveBeenCalledTimes(1)
  })

  it("muestra resultados simulados y publicados", () => {
    renderPanel({
      platforms: ["instagram", "tiktok"],
      results: [
        { platform: "instagram", status: "published" },
        { platform: "tiktok", status: "simulated" },
      ],
    })
    expect(screen.getByText("Publicado")).toBeInTheDocument()
    expect(screen.getByText("Simulado")).toBeInTheDocument()
  })

  it("muestra el error de un resultado fallido", () => {
    renderPanel({
      platforms: ["youtube"],
      results: [{ platform: "youtube", status: "failed", error: "Token expirado" }],
    })
    expect(screen.getByText("Token expirado")).toBeInTheDocument()
  })
})
