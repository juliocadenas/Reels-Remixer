"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useClient } from "@/lib/client-store"
import {
  BarChart3,
  Eye,
  Heart,
  Loader2,
  RefreshCw,
  TrendingUp,
} from "lucide-react"

interface PlatformStats {
  platform: string
  handle: string
  stats: {
    followers: number
    totalViews: number
    totalLikes: number
    totalComments: number
    totalShares: number
    engagementRate: number
    topPosts: { title: string; likes: number; comments: number }[]
    lastSync: string
  }
}

interface Report {
  summary: { totalPublished: number; postsThisPeriod: number }
  platforms: PlatformStats[]
  recentPosts: { id: string; date: string; platform: string; type: string; copy: string | null; status: string }[]
}

export default function AnalyticsPage() {
  const { currentClient } = useClient()
  const [report, setReport] = useState<Report | null>(null)
  const [loading] = useState(false)
  const [syncing, setSyncing] = useState(false)

  async function loadReport() {
    if (!currentClient) return
    try {
      const res = await fetch(`/api/analytics/report?clientId=${currentClient.id}`)
      const data = await res.json()
      setReport(data.report)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => { loadReport() }, [currentClient]) // eslint-disable-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps

  async function handleSync() {
    if (!currentClient) return
    setSyncing(true)
    try {
      await fetch("/api/analytics/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: currentClient.id }),
      })
      loadReport()
    } catch (err) {
      console.error(err)
    } finally {
      setSyncing(false)
    }
  }

  function formatNumber(n: number): string {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "M"
    if (n >= 1000) return (n / 1000).toFixed(1) + "K"
    return n.toString()
  }

  if (!currentClient) {
    return (
      <div className="p-6">
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-6 text-sm text-amber-600">
            Selecciona un cliente para ver sus analíticas.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/20 to-teal-500/20">
            <BarChart3 className="h-5 w-5 text-emerald-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Analítica</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              KPIs de {currentClient.name}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Sincronizando..." : "Sincronizar"}
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : report ? (
        <div className="space-y-6">
          {/* Summary cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-border/50 bg-card/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <BarChart3 className="h-4 w-4" /> Publicaciones
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{report.summary.totalPublished}</p>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Eye className="h-4 w-4" /> Vistas totales
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {report.platforms.reduce((s, p) => s + (p.stats.totalViews || 0), 0) > 0
                    ? formatNumber(report.platforms.reduce((s, p) => s + (p.stats.totalViews || 0), 0))
                    : "—"}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Heart className="h-4 w-4" /> Interacciones
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {formatNumber(report.platforms.reduce((s, p) => s + (p.stats.totalLikes || 0), 0))}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <TrendingUp className="h-4 w-4" /> Engagement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {report.platforms.length > 0
                    ? (report.platforms.reduce((s, p) => s + (p.stats.engagementRate || 0), 0) / report.platforms.length).toFixed(1) + "%"
                    : "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Platform breakdown */}
          {report.platforms.map((p) => (
            <Card key={p.platform} className="border-border/50 bg-card/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base capitalize">
                  {p.platform}
                  <Badge variant="outline" className="text-xs">{p.handle}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Seguidores</p>
                    <p className="text-lg font-bold">{formatNumber(p.stats.followers)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Likes</p>
                    <p className="text-lg font-bold">{formatNumber(p.stats.totalLikes)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Comentarios</p>
                    <p className="text-lg font-bold">{formatNumber(p.stats.totalComments)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Engagement</p>
                    <p className="text-lg font-bold">{p.stats.engagementRate}%</p>
                  </div>
                </div>
                {p.stats.topPosts?.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Top posts</p>
                    <div className="space-y-1">
                      {p.stats.topPosts.slice(0, 3).map((post, i) => (
                        <div key={i} className="flex items-center justify-between rounded-md bg-background px-3 py-1.5 text-xs">
                          <span className="flex-1 truncate">{post.title}</span>
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Heart className="h-3 w-3" /> {post.likes}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Recent posts */}
          {report.recentPosts.length > 0 && (
            <Card className="border-border/50 bg-card/50">
              <CardHeader>
                <CardTitle className="text-sm">Publicaciones recientes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {report.recentPosts.slice(0, 10).map((post) => (
                    <div key={post.id} className="flex items-center justify-between rounded-md bg-background px-3 py-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="px-1 py-0 text-[10px] capitalize">{post.type}</Badge>
                        <span className="capitalize text-muted-foreground">{post.platform}</span>
                        <span className="text-muted-foreground">{new Date(post.date).toLocaleDateString("es-ES")}</span>
                      </div>
                      <span className="text-xs capitalize">{post.status}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : null}
    </div>
  )
}
