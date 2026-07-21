import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET() {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const clients = await prisma.client.findMany({
      where: { ownerId: session.user.id },
      select: {
        id: true,
        name: true,
        slug: true,
        niche: true,
        status: true,
        brandKit: true,
        strategy: {
          select: { id: true, createdAt: true },
        },
        socialAccounts: {
          select: { platform: true, handle: true },
        },
      },
      orderBy: { createdAt: "asc" },
    })

    const formatted = clients.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      niche: c.niche,
      status: c.status,
      brandKit: c.brandKit ? JSON.parse(c.brandKit) : null,
      hasStrategy: !!c.strategy,
      strategyCreatedAt: c.strategy?.createdAt ?? null,
      socialAccounts: c.socialAccounts,
    }))

    return NextResponse.json({ clients: formatted })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load clients"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
