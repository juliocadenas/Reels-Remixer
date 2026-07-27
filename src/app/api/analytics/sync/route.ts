import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { syncInstagramAnalytics, generateMockStats } from "@/lib/analytics/sync"
import { decryptJSON, encryptJSON } from "@/lib/crypto"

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
      let stats
      const creds = account.credentials ? decryptJSON<Record<string, string>>(account.credentials) : {}

      if (account.platform === "instagram" && creds.accessToken) {
        stats = await syncInstagramAnalytics(creds.accessToken)
      } else {
        stats = generateMockStats()
      }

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
