import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getConnectedPlatforms } from "@/lib/platform-oauth"

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const platforms = await getConnectedPlatforms(session.user.id)
  return NextResponse.json({ platforms })
}

export async function DELETE(request: Request) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { platform } = await request.json() as { platform: string }
  const { removePlatformTokens } = await import("@/lib/platform-oauth")
  await removePlatformTokens(session.user.id, platform)

  return NextResponse.json({ success: true })
}
