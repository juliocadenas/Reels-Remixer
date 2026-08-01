import { describe, it, expect } from "vitest"
import { slugify } from "../client-utils"

describe("slugify", () => {
  it("convierte a kebab-case lowercase", () => {
    expect(slugify("Mi Cliente")).toBe("mi-cliente")
    expect(slugify("Restaurante La Tasca")).toBe("restaurante-la-tasca")
  })

  it("elimina acentos (NFD normalize)", () => {
    expect(slugify("Café Brasileño")).toBe("cafe-brasileno")
    expect(slugify("NIÑO útil")).toBe("nino-util")
  })

  it("elimina caracteres especiales", () => {
    expect(slugify("Cliente @#$%")).toBe("cliente")
    expect(slugify("Foo & Bar!")).toBe("foo-bar")
  })

  it("colapsa múltiples separadores", () => {
    expect(slugify("foo   bar")).toBe("foo-bar")
    expect(slugify("foo---bar")).toBe("foo-bar")
  })

  it("trim leading/trailing dashes", () => {
    expect(slugify("---foo---")).toBe("foo")
  })

  it("devuelve 'client' para input vacío o solo símbolos", () => {
    expect(slugify("")).toBe("client")
    expect(slugify("@#$%")).toBe("client")
    expect(slugify("   ")).toBe("client")
  })

  it("preserva dígitos", () => {
    expect(slugify("Cliente 123")).toBe("cliente-123")
  })

  it("lowercase solo ASCII", () => {
    expect(slugify("ABCDEF")).toBe("abcdef")
  })
})
