"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Camera, Loader2, Music, Send, Users, Video } from "lucide-react"

interface PublishResult {
  platform: string
  status: string
  error?: string
}

interface PublishPanelProps {
  /** Indica si hay un resultado de remix para publicar */
  hasResult: boolean
  platforms: string[]
  onChangePlatforms: (platforms: string[]) => void
  publishing: boolean
  onPublish: () => void
  results: PublishResult[] | null
}

const PLATFORM_OPTIONS = [
  { id: "instagram", label: "Instagram", icon: Camera },
  { id: "tiktok", label: "TikTok", icon: Music },
  { id: "youtube", label: "YouTube", icon: Video },
  { id: "linkedin", label: "LinkedIn", icon: Users },
] as const

/**
 * Panel de publicación en redes sociales.
 * Selección de plataformas, botón de publicar y resultados.
 */
export function PublishPanel({
  hasResult,
  platforms,
  onChangePlatforms,
  publishing,
  onPublish,
  results,
}: PublishPanelProps) {
  if (!hasResult) return null

  const togglePlatform = (id: string) => {
    onChangePlatforms(
      platforms.includes(id)
        ? platforms.filter((p) => p !== id)
        : [...platforms, id]
    )
  }

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <Send className="h-4 w-4 text-purple-500" />
          Publicar
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {PLATFORM_OPTIONS.map((p) => {
            const Icon = p.icon
            const selected = platforms.includes(p.id)
            return (
              <Button
                key={p.id}
                size="xs"
                variant={selected ? "default" : "outline"}
                onClick={() => togglePlatform(p.id)}
                className="gap-1.5 capitalize"
              >
                <Icon className="h-3.5 w-3.5" />
                {p.label}
              </Button>
            )
          })}
        </div>

        <Button
          className="w-full gap-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700"
          size="sm"
          onClick={onPublish}
          disabled={publishing || platforms.length === 0}
        >
          {publishing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {publishing
            ? "Publicando..."
            : `Publicar en ${platforms.length} plataforma${platforms.length !== 1 ? "s" : ""}`}
        </Button>

        {results?.map((r) => (
          <div
            key={r.platform}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
              r.status === "published" || r.status === "simulated"
                ? "bg-green-500/10 text-green-600"
                : "bg-destructive/10 text-destructive"
            }`}
          >
            <span className="capitalize font-medium">{r.platform}</span>
            <span className="text-muted-foreground">·</span>
            <span>
              {r.status === "simulated"
                ? "Simulado"
                : r.status === "published"
                  ? "Publicado"
                  : r.error || "Error"}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
