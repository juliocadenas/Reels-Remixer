"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useClient } from "@/lib/client-store"
import NextImage from "next/image"
import { Wand2, Loader2, Download, Sparkles, ImageIcon } from "lucide-react"

const FORMATS = [
  { id: "instagram-post", label: "Post IG" },
  { id: "instagram-story", label: "Story IG" },
  { id: "facebook-ad", label: "Facebook Ad" },
  { id: "twitter-post", label: "Twitter" },
  { id: "linkedin-banner", label: "LinkedIn" },
  { id: "youtube-thumbnail", label: "YT Thumb" },
  { id: "tiktok-video", label: "TikTok" },
]

const STYLES = [
  { id: "minimalist", label: "Minimalista" },
  { id: "bold", label: "Bold" },
  { id: "corporate", label: "Corporativo" },
  { id: "neon", label: "Neon" },
  { id: "retro", label: "Retro" },
  { id: "luxury", label: "Lujo" },
  { id: "playful", label: "Playful" },
  { id: "editorial", label: "Editorial" },
]

export default function DesignerPage() {
  const { currentClient } = useClient()
  const [prompt, setPrompt] = useState("")
  const [format, setFormat] = useState("instagram-post")
  const [style, setStyle] = useState("minimalist")
  const [images, setImages] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [source, setSource] = useState<string | null>(null)

  async function handleGenerate() {
    if (!prompt.trim()) return
    setLoading(true)
    setImages([])
    try {
      const res = await fetch("/api/design/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          format,
          style,
          brandKit: currentClient?.niche || undefined,
        }),
      })
      const data = await res.json()
      setImages(data.images || [])
      setSource(data.source || null)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleDownload(url: string) {
    try {
      const res = await fetch(url)
      const blob = await res.blob()
      const a = document.createElement("a")
      a.href = URL.createObjectURL(blob)
      a.download = `agenzy-${format}-${Date.now()}.png`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch {
      window.open(url, "_blank")
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-pink-500/20 to-rose-500/20">
          <Wand2 className="h-5 w-5 text-pink-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Diseñador Gráfico</h1>
          <p className="mt-1 text-sm text-muted-foreground">Crea piezas gráficas con IA — ComfyUI en NAB9</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        {/* Controls */}
        <Card className="h-fit border-border/50 bg-card/50">
          <CardHeader>
            <CardTitle className="text-sm">Configuración</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <textarea
              className="min-h-[120px] w-full resize-none rounded-lg border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Describe la imagen que quieres generar..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Formato</p>
              <div className="flex flex-wrap gap-1.5">
                {FORMATS.map((f) => (
                  <Badge
                    key={f.id}
                    variant={format === f.id ? "default" : "outline"}
                    className="cursor-pointer px-2.5 py-1 text-[11px]"
                    onClick={() => setFormat(f.id)}
                  >
                    {f.label}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Estilo</p>
              <div className="flex flex-wrap gap-1.5">
                {STYLES.map((s) => (
                  <Badge
                    key={s.id}
                    variant={style === s.id ? "default" : "outline"}
                    className="cursor-pointer px-2.5 py-1 text-[11px]"
                    onClick={() => setStyle(s.id)}
                  >
                    {s.label}
                  </Badge>
                ))}
              </div>
            </div>

            <Button
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className="w-full gap-2"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loading ? "Generando..." : "Generar diseño"}
            </Button>

            {source && (
              <p className="text-center text-[10px] text-muted-foreground">
                Renderizado con {source === "comfyui" ? "ComfyUI (NAB9)" : "placeholder (ComfyUI no disponible)"}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Output */}
        <div className="space-y-4">
          {loading && (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">Generando en NAB9...</p>
              </div>
            </div>
          )}

          {!loading && images.length === 0 && (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <ImageIcon className="mx-auto h-12 w-12 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Tu diseño aparecerá aquí. Describe lo que necesitas y elige formato y estilo.
                </p>
              </div>
            </div>
          )}

          {images.map((url, i) => (
            <Card key={i} className="overflow-hidden border-border/50">
              <div className="relative bg-background/50">
                <NextImage
                  src={url}
                  alt={`Diseño ${i + 1}`}
                  width={500}
                  height={500}
                  className="mx-auto max-h-[500px] w-auto object-contain"
                  style={{ maxHeight: 500, width: "auto" }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="absolute bottom-3 right-3 gap-1.5 shadow-md"
                  onClick={() => handleDownload(url)}
                >
                  <Download className="h-4 w-4" /> Descargar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
