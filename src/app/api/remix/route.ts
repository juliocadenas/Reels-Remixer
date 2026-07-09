import { NextRequest, NextResponse } from "next/server"
import { remixVideo } from "@/lib/remixer"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Inicia sesión para remixear" }, { status: 401 })
    }

    const body = await request.json()
    const {
      remixId,
      inputFile, watermarkFile, reactionFile,
      watermarkPosition, pipPosition, pipSize,
      musicFile, musicVolume,
      captions, captionStyle,
      aspectRatio, trimStart, trimEnd,
    } = body

    if (!inputFile) {
      return NextResponse.json({ error: "inputFile is required" }, { status: 400 })
    }

    const result = await remixVideo(inputFile, {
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
    })

    if (remixId) {
      await prisma.remix.update({
        where: { id: remixId },
        data: {
          remixedVideo: result.outputFile ?? null,
          status: "remixed",
        },
      })
    }

    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Remix failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
