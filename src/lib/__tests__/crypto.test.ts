import { describe, it, expect, beforeEach } from "vitest"
import { encrypt, decrypt, encryptJSON, decryptJSON } from "../crypto"

describe("crypto", () => {
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = "test-secret-key-for-vitest-only"
  })

  it("encrypts and decrypts a string", () => {
    const plaintext = "hello world"
    const ciphertext = encrypt(plaintext)
    expect(ciphertext).not.toBe(plaintext)
    expect(decrypt(ciphertext)).toBe(plaintext)
  })

  it("produces different ciphertext for same input (random IV)", () => {
    const plaintext = "same input"
    const a = encrypt(plaintext)
    const b = encrypt(plaintext)
    expect(a).not.toBe(b)
    expect(decrypt(a)).toBe(plaintext)
    expect(decrypt(b)).toBe(plaintext)
  })

  it("encrypts and decrypts JSON objects", () => {
    const obj = { token: "abc123", refresh: "xyz789" }
    const ciphertext = encryptJSON(obj)
    expect(decryptJSON(ciphertext)).toEqual(obj)
  })

  it("throws on tampered ciphertext", () => {
    const ciphertext = encrypt("secret")
    const tampered = ciphertext.slice(0, -4) + "XXXX"
    expect(() => decrypt(tampered)).toThrow()
  })
})
