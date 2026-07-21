import { describe, it, expect } from "vitest"
import { cn } from "../utils"

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("px-4", "py-2")).toBe("px-4 py-2")
  })

  it("handles conditional classes (clsx syntax)", () => {
    expect(cn("base", false && "hidden", "visible")).toBe("base visible")
  })

  it("handles array syntax", () => {
    expect(cn(["a", "b"], "c")).toBe("a b c")
  })

  it("resolves Tailwind conflicts (twMerge)", () => {
    // 'px-4' should be overridden by 'px-8'
    expect(cn("px-4", "px-8")).toBe("px-8")
  })

  it("resolves padding conflicts", () => {
    expect(cn("p-2", "p-4")).toBe("p-4")
  })

  it("resolves color conflicts", () => {
    expect(cn("text-red-500", "text-blue-700")).toBe("text-blue-700")
  })

  it("returns empty string for no args", () => {
    expect(cn()).toBe("")
  })

  it("handles null and undefined gracefully", () => {
    expect(cn("a", null, undefined, "b")).toBe("a b")
  })
})
