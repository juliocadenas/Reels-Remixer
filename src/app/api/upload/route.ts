import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import { z } from "zod"
import { randomUUID } from "crypto"

const UPLOADS_DIR = path.join(process.cwd(), "storage", "uploads")
const MAX_FILE_SIZE = 500 * 1024 * 1024 // 500MB

// Tipos MIME permitidos para video/imagen
const ALLOWED_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-msvideo",
  "video/x-matroska",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
])

function sanitizeFilename(name: string): string {
  // Eliminar path traversal, caracteres especiales, mantener alfanumérico + . _ -
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .replace(/\.{2,}/g, ".")
    .slice(0, 128)
}

function validateFile(file: File): { ok: boolean; error?: string } {
  // Tamaño
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, error: `Archivo demasiado grande (máx ${MAX_FILE_SIZE / 1024 / 1024}MB)` }
  }
  if (file.size === 0) {
    return { ok: false, error: "Archivo vacío" }
  }

  // MIME type
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return { ok: false, error: `Tipo de archivo no permitido: ${file.type}` }
  }

  // Nombre seguro
  const safeName = sanitizeFilename(file.name)
  if (safeName !== file.name) {
    return { ok: false, error: "Nombre de archivo contiene caracteres no permitidos" }
  }

  return { ok: true }
}

export async function POST(request: NextRequest) {
  try {
    if (!existsSync(UPLOADS_DIR)) await mkdir(UPLOADS_DIR, { recursive: true })

    const formData = await request.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validación estricta
    const validation = validateFile(file)
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Nombre único: uuid + extensión original
    const ext = file.name.split(".").pop()?.toLowerCase() || "mp4"
    const fileName = `${randomUUID()}.${ext}`
    const filePath = path.join(UPLOADS_DIR, fileName)

    await writeFile(filePath, buffer)

    return NextResponse.json({
      success: true,
      fileName,
      url: `/api/media/uploads/${fileName}`,
      size: file.size,
      type: file.type,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}