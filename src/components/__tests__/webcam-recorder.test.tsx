// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { WebcamRecorder } from "../webcam-recorder"

const mockSrcObject = vi.fn()
const srcObjectDescriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "srcObject")
if (!srcObjectDescriptor?.set) {
  Object.defineProperty(HTMLMediaElement.prototype, "srcObject", {
    configurable: true,
    get() {
      return mockSrcObject() as unknown
    },
    set(v: unknown) {
      mockSrcObject(v)
    },
  })
}

describe("WebcamRecorder", () => {
  const mockStream = { getTracks: vi.fn(() => []) } as unknown as MediaStream
  const getUserMedia = vi.fn()

  beforeEach(() => {
    mockSrcObject.mockReset()
    getUserMedia.mockReset()
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia },
      configurable: true,
    })
  })

  it("muestra la preview en vivo después de iniciar la cámara", async () => {
    const user = userEvent.setup()
    getUserMedia.mockResolvedValue(mockStream)

    render(<WebcamRecorder onRecordingComplete={() => {}} />)
    await user.click(screen.getByRole("button", { name: /grabar reacción/i }))

    await waitFor(() => {
      expect(document.querySelector("video")).not.toBeNull()
    })
    expect(mockSrcObject).toHaveBeenCalledWith(mockStream)
    expect(screen.getByRole("button", { name: /iniciar grabación/i })).toBeInTheDocument()
  })

  it("muestra error si el permiso de cámara es denegado", async () => {
    const user = userEvent.setup()
    getUserMedia.mockRejectedValue(new Error("denied"))

    render(<WebcamRecorder onRecordingComplete={() => {}} />)
    await user.click(screen.getByRole("button", { name: /grabar reacción/i }))

    expect(await screen.findByText(/no se pudo acceder a la cámara/i)).toBeInTheDocument()
  })
})
