import { NextRequest, NextResponse } from "next/server"
import { createReadStream, existsSync, statSync } from "fs"
import path from "path"
import { getSession } from "@/lib/auth"

const STORAGE_DIR = path.join(process.cwd(), "storage")

const MIME_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".srt": "text/plain",
}

function toReadable(stream: ReturnType<typeof createReadStream>): ReadableStream {
  return new ReadableStream({
    start(controller) {
      stream.on("data", (chunk) => controller.enqueue(chunk))
      stream.on("end", () => controller.close())
      stream.on("error", (err) => controller.error(err))
    },
    cancel() {
      stream.destroy()
    },
  })
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { path: segments } = await params
  const filePath = path.join(STORAGE_DIR, ...segments)

  const resolved = path.resolve(filePath)
  if (!resolved.startsWith(path.resolve(STORAGE_DIR))) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 })
  }

  if (!existsSync(resolved)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const stat = statSync(resolved)
  const ext = path.extname(resolved).toLowerCase()
  const contentType = MIME_TYPES[ext] || "application/octet-stream"
  const total = stat.size

  const rangeHeader = request.headers.get("range")
  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader)
    let start: number
    let end: number

    if (match && match[1] === "" && match[2] !== "") {
      const suffix = parseInt(match[2], 10)
      start = Math.max(0, total - suffix)
      end = total - 1
    } else {
      start = match?.[1] ? parseInt(match[1], 10) : 0
      end = match?.[2] ? parseInt(match[2], 10) : total - 1
    }

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${total}` },
      })
    }

    if (end >= total) end = total - 1
    const chunkSize = end - start + 1
    const stream = createReadStream(resolved, { start, end })

    return new Response(toReadable(stream), {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": String(chunkSize),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    })
  }

  const stream = createReadStream(resolved)
  return new Response(toReadable(stream), {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  })
}
