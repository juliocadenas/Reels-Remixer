import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET() {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const remixes = await prisma.remix.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        socialPosts: {
          select: { id: true, platform: true, status: true },
        },
      },
    })

    return NextResponse.json({ remixes })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load history"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
