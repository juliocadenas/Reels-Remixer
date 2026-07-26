import { NextResponse } from "next/server"
import { runCleanup } from "@/lib/cleanup"

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization")
    const expectedToken = `Bearer ${process.env.CRON_SECRET}`

    if (process.env.CRON_SECRET && authHeader !== expectedToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await runCleanup()

    return NextResponse.json({
      success: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cleanup failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
