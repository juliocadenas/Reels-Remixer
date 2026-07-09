"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  ArrowLeft, Camera, Copy, Film, Loader2, Music, Play, Scissors, Send,
  Sparkles, Upload, Video, Wand2, Mic2, Clock, Crop,
} from "lucide-react"
import { useSearchParams, useRouter } from "next/navigation"
import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Separator } from "@/components/ui/separator"
import { WebcamRecorder } from "@/components/webcam-recorder"

interface RemixResult {
  outputFile: string
  duration: number
}

const aspectOptions = [
  { id: "original", label: "Original" },
  { id: "9:16", label: "9:16 (Reels/Shorts)" },
  { id: "16:9", label: "16:9 (YouTube)" },
  { id: "1:1", label: "1:1 (Feed IG)" },
  { id: "4:5", label: "4:5 (IG Portrait)" },
]

function StudioContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const videoFile = searchParams.get("file")
  const remixId = searchParams.get("remixId")

  const [remixing, setRemixing] = useState(false)
  const [result, setResult] = useState<RemixResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Assets
  const [logoFile, setLogoFile] = useState<string | null>(null)
  const [reactionFile, setReactionFile] = useState<string | null>(null)
  const [musicFile, setMusicFile] = useState<string | null>(null)
  const [uploading, setUploading] = useState<string | null>(null)

  // Positions
  const [wmPos, setWmPos] = useState("bottom-right")
  const [pipPos, setPipPos] = useState("bottom-left")
  const [pipSize, setPipSize] = useState(25)

  // Aspect ratio
  const [aspectRatio, setAspectRatio] = useState("original")

  // Trim
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)

  // Captions
  const [captionsEnabled, setCaptionsEnabled] = useState(false)
  const [captionStyle, setCaptionStyle] = useState("white")
  const [captionText, setCaptionText] = useState("")

  // Music
  const [musicVolume, setMusicVolume] = useState(30)

  // Copy
  const [copyText, setCopyText] = useState("")
  const [generatingCopy, setGeneratingCopy] = useState(false)

  // Publish
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([])
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<{ results: { platform: string; status: string; error?: string }[] } | null>(null)

  const fileUrl = videoFile ? `/${videoFile}` : null

  async function handleUpload(type: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(type)
    const formData = new FormData()
    formData.append("file", file)

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      if (type === "logo") setLogoFile(data.fileName)
      else if (type === "reaction") setReactionFile(data.fileName)
      else if (type === "music") setMusicFile(data.fileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setUploading(null)
    }
  }

  function buildCaptionsSRT(): string | null {
    if (!captionsEnabled || !captionText.trim()) return null
    const lines = captionText.trim().split("\n").filter(Boolean)
    const words = captionText.trim().split(/\s+/)
    const wps = 3
    const groups: string[] = []
    for (let i = 0; i < words.length; i += wps) {
      groups.push(words.slice(i, i + wps).join(" "))
    }
    return groups
      .map((g, i) => {
        const start = (i * (wps / 2)).toFixed(1)
        const end = ((i + 1) * (wps / 2)).toFixed(1)
        return `${i + 1}\n00:00:${String(Math.floor(+start / 60)).padStart(2, "0")},${String(Math.floor(+start % 1 * 1000)).padStart(3, "0")} --> 00:00:${String(Math.floor(+end / 60)).padStart(2, "0")},${String(Math.floor(+end % 1 * 1000)).padStart(3, "0")}\n${g}`
      })
      .join("\n\n")
  }

  async function handleRemix() {
    if (!videoFile) return
    setRemixing(true)
    setError(null)
    setResult(null)

    try {
      const res = await fetch("/api/remix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remixId: remixId ?? undefined,
          inputFile: videoFile,
          watermarkFile: logoFile,
          reactionFile,
          musicFile,
          musicVolume,
          watermarkPosition: wmPos,
          pipPosition: pipPos,
          pipSize: pipSize / 100,
          aspectRatio: aspectRatio === "original" ? undefined : aspectRatio,
          trimStart: trimStart > 0 ? trimStart : undefined,
          trimEnd: trimEnd > 0 ? trimEnd : undefined,
          captions: buildCaptionsSRT(),
          captionStyle,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remix failed")
    } finally {
      setRemixing(false)
    }
  }

  async function generateCopy(source: string) {
    setGeneratingCopy(true)
    setError(null)
    try {
      const res = await fetch("/api/copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: source === "ai" ? undefined : source,
          platform: "instagram",
          title: "Video viral",
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setCopyText(data.copy)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error generando copy")
    } finally {
      setGeneratingCopy(false)
    }
  }

  async function handlePublish() {
    if (!result || selectedPlatforms.length === 0 || !copyText) return
    setPublishing(true)
    setError(null)
    setPublishResult(null)
    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remixId: remixId ?? undefined, videoPath: result.outputFile, copy: copyText, platforms: selectedPlatforms }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setPublishResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al publicar")
    } finally {
      setPublishing(false)
    }
  }

  if (!videoFile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Card className="w-96">
          <CardHeader>
            <CardTitle>No hay video</CardTitle>
            <CardDescription>Primero descarga un video desde la página principal.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/"><Button>Ir al inicio</Button></Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link href="/"><Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button></Link>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">Remix<span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-pink-500">Studio</span></span>
            </div>
          </div>
          <Button size="sm" onClick={handleRemix} disabled={remixing}
            className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600">
            {remixing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            {remixing ? "Remixeando..." : "Remixear"}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Preview + Copy */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader><CardTitle className="flex items-center gap-2"><Play className="h-5 w-5 text-purple-500" />Vista previa</CardTitle></CardHeader>
              <CardContent>
                {result ? (
                  <video src={`/${result.outputFile}`} controls className="w-full rounded-lg" style={{ maxHeight: 500 }} />
                ) : fileUrl ? (
                  <video src={fileUrl} controls className="w-full rounded-lg" style={{ maxHeight: 500 }} />
                ) : null}
              </CardContent>
            </Card>

            {/* Copy */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Copy className="h-5 w-5 text-purple-500" />Copy para publicación</CardTitle>
                <CardDescription>Elige plantilla o genera con IA</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button size="xs" variant="outline" onClick={() => generateCopy("ai")} disabled={generatingCopy} className="gap-1.5">
                    {generatingCopy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}Sugerir con IA
                  </Button>
                  {["reaction-simple", "afiliado-beneficio", "curiosidad", "testimonial"].map((t) => (
                    <Button key={t} size="xs" variant="outline" onClick={() => generateCopy(t)} className="gap-1.5 capitalize">
                      {t.replace("-", " ")}
                    </Button>
                  ))}
                </div>
                <textarea value={copyText} onChange={(e) => setCopyText(e.target.value)}
                  placeholder="Escribe aquí el copy..." rows={5}
                  className="min-h-[120px] w-full rounded-lg border border-border bg-background p-3 text-sm focus:border-purple-500/50 focus:outline-none focus:ring-2 focus:ring-purple-500/20" />
              </CardContent>
            </Card>
          </div>

          {/* Controls sidebar */}
          <div className="space-y-6">
            {/* Assets */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader><CardTitle className="text-sm">Assets</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <AssetUpload label="Logo / Marca de agua" accept="image/png,image/jpeg" icon={Camera}
                  uploading={uploading === "logo"} file={logoFile} onUpload={(e) => handleUpload("logo", e)} />
                <div>
                  <Label className="text-xs text-muted-foreground">Video de reacción</Label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <AssetUploadBtn accept="video/mp4,video/webm" icon={Upload} label={reactionFile ? "Cambiar" : "Subir video"}
                      uploading={uploading === "reaction"} onUpload={(e) => handleUpload("reaction", e)} />
                    <WebcamRecorder onRecordingComplete={(fn) => setReactionFile(fn)} />
                    {reactionFile && <Badge variant="secondary" className="text-xs">Listo</Badge>}
                  </div>
                </div>
                <AssetUpload label="Música de fondo" accept="audio/mpeg,audio/mp3,audio/wav" icon={Music}
                  uploading={uploading === "music"} file={musicFile} onUpload={(e) => handleUpload("music", e)} />
              </CardContent>
            </Card>

            {/* Video settings */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Crop className="h-4 w-4 text-purple-500" />Video</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {/* Aspect ratio */}
                <div>
                  <Label className="text-xs text-muted-foreground">Relación de aspecto</Label>
                  <div className="mt-1.5 grid grid-cols-2 gap-1">
                    {aspectOptions.map((a) => (
                      <Button key={a.id} size="xs" variant={aspectRatio === a.id ? "default" : "outline"}
                        onClick={() => setAspectRatio(a.id)} className="text-[10px]">{a.label}</Button>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Trim */}
                <div>
                  <Label className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> Recorte</Label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] text-muted-foreground mb-1">Inicio (s): {trimStart}</p>
                      <input type="range" min={0} max={30} step={0.5} value={trimStart}
                        onChange={(e) => setTrimStart(parseFloat(e.target.value))} className="w-full" />
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground mb-1">Duración (s): {trimEnd || "Completo"}</p>
                      <input type="range" min={0} max={60} step={1} value={trimEnd}
                        onChange={(e) => setTrimEnd(parseFloat(e.target.value))} className="w-full" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Overlays */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader><CardTitle className="text-sm">Posiciones</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <PosGrid label="Marca de agua" value={wmPos} onChange={setWmPos} />
                <Separator />
                <PosGrid label="Video reacción (PIP)" value={pipPos} onChange={setPipPos} />
                <div>
                  <Label className="text-xs text-muted-foreground">Tamaño PIP: {pipSize}%</Label>
                  <input type="range" min={15} max={50} value={pipSize}
                    onChange={(e) => setPipSize(parseInt(e.target.value))} className="mt-1.5 w-full" />
                </div>
                <Separator />
                <div>
                  <Label className="text-xs text-muted-foreground flex items-center gap-1"><Music className="h-3 w-3" />Vol. música: {musicVolume}%</Label>
                  <input type="range" min={0} max={100} value={musicVolume}
                    onChange={(e) => setMusicVolume(parseInt(e.target.value))} className="mt-1.5 w-full" />
                </div>
              </CardContent>
            </Card>

            {/* Captions */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Mic2 className="h-4 w-4 text-purple-500" />Subtítulos
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Button size="xs" variant={captionsEnabled ? "default" : "outline"}
                    onClick={() => setCaptionsEnabled(!captionsEnabled)}
                    className="gap-1.5">
                    <Mic2 className="h-3 w-3" />{captionsEnabled ? "Activado" : "Desactivado"}
                  </Button>
                  {captionsEnabled && ["white", "yellow", "neon"].map((s) => (
                    <Button key={s} size="xs" variant={captionStyle === s ? "default" : "outline"}
                      onClick={() => setCaptionStyle(s)} className="text-[10px] capitalize">{s}</Button>
                  ))}
                </div>
                {captionsEnabled && (
                  <textarea value={captionText} onChange={(e) => setCaptionText(e.target.value)}
                    placeholder="Escribe el texto para los subtítulos (se sincronizarán automáticamente)..."
                    rows={4}
                    className="w-full rounded-lg border border-border bg-background p-2 text-xs focus:border-purple-500/50 focus:outline-none focus:ring-2 focus:ring-purple-500/20" />
                )}
              </CardContent>
            </Card>

            {/* Publish */}
            {result && (
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Send className="h-4 w-4 text-purple-500" />Publicar</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: "instagram", label: "Instagram", icon: Camera },
                      { id: "tiktok", label: "TikTok", icon: Music },
                      { id: "youtube", label: "YouTube", icon: Video },
                    ].map((p) => {
                      const Icon = p.icon
                      const sel = selectedPlatforms.includes(p.id)
                      return (
                        <Button key={p.id} size="xs" variant={sel ? "default" : "outline"}
                          onClick={() => setSelectedPlatforms((prev) => sel ? prev.filter((x) => x !== p.id) : [...prev, p.id])}
                          className="gap-1.5 capitalize">
                          <Icon className="h-3.5 w-3.5" />{p.label}
                        </Button>
                      )
                    })}
                  </div>
                  <Button className="w-full gap-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700"
                    size="sm" onClick={handlePublish} disabled={publishing || selectedPlatforms.length === 0}>
                    {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {publishing ? "Publicando..." : `Publicar en ${selectedPlatforms.length} plataforma${selectedPlatforms.length !== 1 ? "s" : ""}`}
                  </Button>
                  {publishResult?.results.map((r) => (
                    <div key={r.platform}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${r.status === "published" || r.status === "simulated" ? "bg-green-500/10 text-green-600" : "bg-destructive/10 text-destructive"}`}>
                      <span className="capitalize font-medium">{r.platform}</span>
                      <span className="text-muted-foreground">·</span>
                      <span>{r.status === "simulated" ? "Simulado" : r.status === "published" ? "Publicado" : r.error || "Error"}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {error && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

// Helper components
type AssetUploadBtnProps = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  accept: string
  uploading: boolean | null
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

function AssetUploadBtn({ label, icon: Icon, accept, uploading, onUpload }: AssetUploadBtnProps) {
  return (
    <Button variant="outline" size="sm" className="relative gap-2" disabled={!!uploading}>
      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      {label}
      <input type="file" accept={accept} className="absolute inset-0 cursor-pointer opacity-0" onChange={onUpload} />
    </Button>
  )
}

type AssetUploadProps = AssetUploadBtnProps & {
  file: string | null
}

function AssetUpload({ label, accept, icon, uploading, file, onUpload }: AssetUploadProps) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="mt-1.5 flex items-center gap-2">
        <AssetUploadBtn label={file ? "Cambiar" : "Subir"} icon={icon} accept={accept} uploading={uploading} onUpload={onUpload} />
        {file && <Badge variant="secondary" className="text-xs">Listo</Badge>}
      </div>
    </div>
  )
}

function PosGrid({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="mt-1.5 grid grid-cols-2 gap-1">
        {["top-left", "top-right", "bottom-left", "bottom-right"].map((p) => (
          <Button key={p} size="xs" variant={value === p ? "default" : "outline"}
            onClick={() => onChange(p)} className="text-[10px] capitalize">{p.replace("-", " ")}</Button>
        ))}
      </div>
    </div>
  )
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-purple-500" /></div>}>
      <StudioContent />
    </Suspense>
  )
}
