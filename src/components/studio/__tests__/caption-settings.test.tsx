// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CaptionSettings } from "../caption-settings"

function renderCaptions(overrides = {}) {
  const props = {
    enabled: false,
    onToggle: vi.fn(),
    style: "white",
    onChangeStyle: vi.fn(),
    text: "",
    onChangeText: vi.fn(),
    ...overrides,
  }
  render(<CaptionSettings {...props} />)
  return props
}

describe("CaptionSettings", () => {
  it("muestra estado desactivado por defecto", () => {
    renderCaptions()
    expect(screen.getByRole("button", { name: /desactivado/i })).toBeInTheDocument()
  })

  it("llama a onToggle al hacer clic", async () => {
    const user = userEvent.setup()
    const props = renderCaptions()
    await user.click(screen.getByRole("button", { name: /desactivado/i }))
    expect(props.onToggle).toHaveBeenCalledTimes(1)
  })

  it("no muestra el textarea si está desactivado", () => {
    renderCaptions({ enabled: false })
    expect(screen.queryByPlaceholderText(/escribe el texto/i)).not.toBeInTheDocument()
  })

  it("muestra el textarea y estilos si está activado", () => {
    renderCaptions({ enabled: true })
    expect(screen.getByPlaceholderText(/escribe el texto/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "white" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "yellow" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "neon" })).toBeInTheDocument()
  })

  it("advierte cuando está activado pero el texto está vacío", () => {
    renderCaptions({ enabled: true, text: "" })
    expect(screen.getByText(/sin texto, el remix no incluirá subtítulos/i)).toBeInTheDocument()
  })

  it("advierte cuando el texto solo tiene espacios", () => {
    renderCaptions({ enabled: true, text: "   " })
    expect(screen.getByText(/sin texto, el remix no incluirá subtítulos/i)).toBeInTheDocument()
  })

  it("no advierte cuando hay texto", () => {
    renderCaptions({ enabled: true, text: "Hola mundo" })
    expect(screen.queryByText(/sin texto, el remix no incluirá subtítulos/i)).not.toBeInTheDocument()
  })

  it("llama a onChangeText al escribir", async () => {
    const user = userEvent.setup()
    const props = renderCaptions({ enabled: true })
    await user.type(screen.getByPlaceholderText(/escribe el texto/i), "hola")
    expect(props.onChangeText).toHaveBeenCalled()
  })

  it("llama a onChangeStyle al seleccionar un estilo", async () => {
    const user = userEvent.setup()
    const props = renderCaptions({ enabled: true })
    await user.click(screen.getByRole("button", { name: "neon" }))
    expect(props.onChangeStyle).toHaveBeenCalledWith("neon")
  })
})
