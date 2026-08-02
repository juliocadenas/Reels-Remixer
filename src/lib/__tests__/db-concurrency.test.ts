import { describe, it, expect, afterAll } from "vitest"
import Database from "better-sqlite3"
import { mkdtempSync, rmSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"

const dir = mkdtempSync(join(tmpdir(), "rr-wal-"))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe("SQLite hardening (WAL + busy_timeout)", () => {
  it("aplica journal_mode=WAL y busy_timeout a la conexión", () => {
    const db = new Database(join(dir, "basic.db"), { timeout: 5000 })
    db.pragma("journal_mode=WAL")
    db.pragma("busy_timeout=5000")
    expect(db.pragma("journal_mode", { simple: true })).toBe("wal")
    expect(db.pragma("busy_timeout", { simple: true })).toBe(5000)
    db.close()
  })

  it("WAL persiste en el db file entre conexiones distintas", () => {
    const dbPath = join(dir, "persist.db")
    const a = new Database(dbPath, { timeout: 5000 })
    a.pragma("journal_mode=WAL")
    a.close()

    const b = new Database(dbPath, { timeout: 5000 })
    expect(b.pragma("journal_mode", { simple: true })).toBe("wal")
    b.close()
  })

  it("dos conexiones escriben sin error con WAL + busy_timeout", () => {
    const dbPath = join(dir, "concurrent.db")
    const a = new Database(dbPath, { timeout: 5000 })
    a.pragma("journal_mode=WAL")
    a.exec("CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, v TEXT)")

    const b = new Database(dbPath, { timeout: 5000 })
    const insA = a.prepare("INSERT INTO t (v) VALUES (?)")
    const insB = b.prepare("INSERT INTO t (v) VALUES (?)")

    a.transaction(() => {
      insA.run("a1")
      insA.run("a2")
    })()
    b.transaction(() => {
      insB.run("b1")
      insB.run("b2")
    })()

    const row = a.prepare("SELECT COUNT(*) as c FROM t").get() as { c: number }
    expect(row.c).toBe(4)
    a.close()
    b.close()
  })
})
