import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { syncAccountStats } from "@/lib/analytics/sync"
import { decryptJSON } from "@/lib/crypto"
import type { PlatformCredentials } from "@/lib/publishers"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { clientId } = body
    if (!clientId) return NextResponse.json({ error: "clientId is required" }, { status: 400 })

    const client = await prisma.client.findFirst({
      where: { id: clientId, ownerId: session.user.id },
      select: {
        id: true,
        socialAccounts: { select: { id: true, platform: true, credentials: true } },
      },
    })
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 })

    const results: Record<string, unknown> = {}
    for (const account of client.socialAccounts) {
      const creds = account.credentials
        ? decryptJSON<PlatformCredentials>(account.credentials)
        : {}

      const stats = await syncAccountStats(account.platform, creds)

      await prisma.socialAccount.update({
        where: { id: account.id },
        data: { analytics: JSON.stringify(stats) },
      })

      results[account.platform] = stats
    }

    return NextResponse.json({ synced: true, results })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
