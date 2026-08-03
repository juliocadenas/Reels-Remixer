import { NextRequest, NextResponse } from "next/server"
import { access } from "fs/promises"
import path from "path"
import { getSession } from "@/lib/auth"
import { enqueueJob } from "@/lib/job-queue"
import { remixSchema } from "@/lib/schemas"

async function fileExists(absPath: string): Promise<boolean> {
  try {
    await access(absPath)
    return true
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Inicia sesión para remixear" }, { status: 401 })
    }

    const body = await request.json()
    const parsed = remixSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    }

    const {
      remixId,
      inputFile, watermarkFile, reactionFile,
      watermarkPosition, pipPosition, pipSize,
      musicFile, musicVolume,
      captions, captionStyle,
      aspectRatio, trimStart, trimEnd,
    } = parsed.data

    const absInput = path.isAbsolute(inputFile)
      ? inputFile
      : path.resolve(process.cwd(), "storage", inputFile)

    if (!(await fileExists(absInput))) {
      return NextResponse.json(
        { error: "El video original no existe. Descárgalo de nuevo desde la página principal." },
        { status: 404 }
      )
    }

    const uploadsDir = path.resolve(process.cwd(), "storage", "uploads")
    for (const asset of [watermarkFile, reactionFile, musicFile]) {
      if (!asset) continue
      if (!(await fileExists(path.join(uploadsDir, path.basename(asset))))) {
        return NextResponse.json(
          { error: `El archivo "${asset}" ya no existe. Vuelve a subirlo.` },
          { status: 404 }
        )
      }
    }

    const jobId = await enqueueJob("remix", session.user.id, {
      absInput,
      remixId,
      options: {
        inputFile,
        watermarkFile,
        reactionFile,
        watermarkPosition,
        pipPosition,
        pipSize,
        musicFile,
        musicVolume,
        captions,
        captionStyle,
        aspectRatio,
        trimStart,
        trimEnd,
      },
    })

    return NextResponse.json({ success: true, jobId })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Remix failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
