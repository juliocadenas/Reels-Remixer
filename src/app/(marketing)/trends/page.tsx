"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useClient } from "@/lib/client-store"
import { Sparkles, TrendingUp, Hash, Loader2, Copy, Check, ArrowUp, ArrowDown, Minus, Camera, Music2, Video, Users, MessageSquare, Globe } from "lucide-react"

const PLATFORM_ICONS: Record<string, React.ElementType> = {
  instagram: Camera,
  tiktok: Music2,
  youtube: Video,
  linkedin: Users,
  twitter: MessageSquare,
  facebook: Globe,
}

interface Trend {
  topic: string
  platform: string
  momentum: string
  description: string
  relevance: number
}

interface Hashtag {
  tag: string
  volume: string
  category: string
  trending: boolean
}

export default function TrendsPage() {
  const { currentClient } = useClient()
  const [data, setData] = useState<{ niche: string; trends: Trend[]; hashtags: Hashtag[] } | null>(null)
  const [loading, setLoading] = useState(false)
  const [copiedHash, setCopiedHash] = useState<string | null>(null)

  async function handleDiscover() {
    setLoading(true)
    try {
      const res = await fetch("/api/trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: currentClient?.id }),
      })
      const json = await res.json()
      setData(json)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy(text: string) {
    await navigator.clipboard.writeText(text)
    setCopiedHash(text)
    setTimeout(() => setCopiedHash(null), 2000)
  }

  const momentumIcon: Record<string, React.ElementType> = {
    rising: ArrowUp,
    peak: Minus,
    declining: ArrowDown,
  }

  const momentumColor: Record<string, string> = {
    rising: "text-emerald-500",
    peak: "text-amber-500",
    declining: "text-red-500",
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
            <TrendingUp className="h-5 w-5 text-purple-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tendencias & Hashtags</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Descubre qué está trendiendo en tu nicho y genera hashtags optimizados
            </p>
          </div>
        </div>
        <Button onClick={handleDiscover} disabled={loading} className="gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? "Analizando..." : "Descubrir tendencias"}
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">Analizando tendencias para {currentClient?.name || "tu nicho"}...</p>
          </div>
        </div>
      )}

      {!loading && !data && (
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <Hash className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              Haz clic en &quot;Descubrir tendencias&quot; para analizar oportunidades en tu nicho.
            </p>
          </div>
        </div>
      )}

      {data && (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* Trends */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">
              Tendencias en <span className="text-purple-500">{data.niche}</span>
            </h2>
            {data.trends.map((t, i) => {
              const Icon = PLATFORM_ICONS[t.platform] || Globe
              const MomentumIcon = momentumIcon[t.momentum] || Minus
              return (
                <Card key={i} className="border-border/50 bg-card/50">
                  <CardContent className="flex items-start gap-4 p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-background">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">{t.topic}</p>
                        <Badge variant="outline" className="text-[10px] capitalize">{t.platform}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MomentumIcon className={`h-4 w-4 ${momentumColor[t.momentum] || ""}`} />
                        <span className="capitalize">{t.momentum}</span>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Relevancia</p>
                        <p className="text-sm font-bold">{t.relevance}/10</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Hashtags */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Hashtags sugeridos</h2>
            {(["alto", "medio", "nicho"] as const).map((vol) => (
              <Card key={vol} className="border-border/50 bg-card/50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-xs font-medium capitalize text-muted-foreground">
                    <Hash className="h-3 w-3" />
                    Volumen {vol === "alto" ? "alto" : vol === "medio" ? "medio" : "nicho"}
                    <Badge variant="secondary" className="ml-auto text-[10px]">
                      {data.hashtags.filter((h) => h.volume === vol).length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-1.5">
                    {data.hashtags
                      .filter((h) => h.volume === vol)
                      .map((h) => (
                        <Badge
                          key={h.tag}
                          variant={h.trending ? "default" : "secondary"}
                          className="flex cursor-pointer items-center gap-1 px-2 py-1 text-[11px]"
                          onClick={() => handleCopy(h.tag)}
                        >
                          {copiedHash === h.tag ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {h.tag}
                        </Badge>
                      ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
