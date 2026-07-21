"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useClient } from "@/lib/client-store"
import { Loader2, Copy, Check, Sparkles, Camera, Music2, Video, Users, MessageSquare, Globe } from "lucide-react"
import { useState } from "react"

const PLATFORMS = [
  { id: "instagram", label: "Instagram Reel", icon: Camera },
  { id: "tiktok", label: "TikTok", icon: Music2 },
  { id: "youtube", label: "YouTube Shorts", icon: Video },
  { id: "linkedin", label: "LinkedIn", icon: Users },
  { id: "twitter", label: "X / Twitter", icon: MessageSquare },
]

interface Variant {
  copy: string
  strategy: string
  format: string
}

export default function RepurposePage() {
  const { currentClient } = useClient()
  const [source, setSource] = useState("")
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["instagram", "tiktok", "youtube"])
  const [results, setResults] = useState<Record<string, Variant> | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [mode, setMode] = useState<"text" | "url">("text")

  function togglePlatform(id: string) {
    setSelectedPlatforms((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    )
  }

  async function handleRepurpose() {
    if (!source.trim() || selectedPlatforms.length === 0) return
    setLoading(true)
    setResults(null)
    try {
      const res = await fetch("/api/repurpose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: mode === "text" ? source : undefined,
          sourceUrl: mode === "url" ? source : undefined,
          platforms: selectedPlatforms,
          clientId: currentClient?.id,
        }),
      })
      const data = await res.json()
      setResults(data.results)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy(text: string, platform: string) {
    await navigator.clipboard.writeText(text)
    setCopied(platform)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-yellow-500/20">
          <Copy className="h-5 w-5 text-amber-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Content Repurposing</h1>
          <p className="mt-1 text-sm text-muted-foreground">Convierte 1 pieza de contenido en múltiples formatos para cada plataforma</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        {/* Input */}
        <Card className="h-fit border-border/50 bg-card/50">
          <CardHeader>
            <CardTitle className="text-sm">Contenido fuente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                variant={mode === "text" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("text")}
                className="flex-1"
              >
                Texto
              </Button>
              <Button
                variant={mode === "url" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("url")}
                className="flex-1"
              >
                URL
              </Button>
            </div>

            {mode === "text" ? (
              <textarea
                className="min-h-[200px] w-full resize-none rounded-lg border bg-background p-3 text-sm outline-none ring-0 focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Pega el texto, script o descripción del contenido a repurpose..."
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            ) : (
              <input
                className="w-full rounded-lg border bg-background p-3 text-sm outline-none ring-0 focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="URL del video o artículo..."
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            )}

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Plataformas destino</p>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => {
                  const Icon = p.icon
                  const active = selectedPlatforms.includes(p.id)
                  return (
                    <Badge
                      key={p.id}
                      variant={active ? "default" : "outline"}
                      className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs"
                      onClick={() => togglePlatform(p.id)}
                    >
                      <Icon className="h-3 w-3" />
                      {p.label}
                    </Badge>
                  )
                })}
              </div>
            </div>

            <Button
              onClick={handleRepurpose}
              disabled={loading || !source.trim() || selectedPlatforms.length === 0}
              className="w-full gap-2"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loading ? "Repurposing..." : "Generar variantes"}
            </Button>
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">
          {loading && (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">Generando variantes para {selectedPlatforms.length} plataformas...</p>
              </div>
            </div>
          )}

          {!loading && !results && (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <Globe className="mx-auto h-12 w-12 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Selecciona contenido fuente y plataformas destino para empezar.
                </p>
              </div>
            </div>
          )}

          {results && Object.entries(results).map(([platform, variant]) => {
            const Icon = PLATFORMS.find((p) => p.id === platform)?.icon || Globe
            return (
              <Card key={platform} className="border-border/50 bg-card/50">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <CardTitle className="text-sm capitalize">{platform}</CardTitle>
                    <Badge variant="secondary" className="text-[10px]">{variant.format}</Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 text-xs"
                    onClick={() => handleCopy(variant.copy, platform)}
                  >
                    {copied === platform ? (
                      <><Check className="h-3 w-3" /> Copiado</>
                    ) : (
                      <><Copy className="h-3 w-3" /> Copiar</>
                    )}
                  </Button>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {variant.copy}
                  </p>
                  {variant.strategy && (
                    <p className="mt-3 text-[11px] text-muted-foreground/60 italic">
                      Estrategia: {variant.strategy}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
