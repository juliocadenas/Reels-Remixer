"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Loader2, Moon, Sparkles, Sun, Wand2 } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { Suspense, useState, useRef } from "react"
import Link from "next/link"
import { useTheme } from "@/components/theme-provider"

// Paneles extraídos
import { VideoPreview } from "@/components/studio/video-preview"
import { CopyEditor } from "@/components/studio/copy-editor"
import { AssetsPanel } from "@/components/studio/assets-panel"
import { VideoSettings } from "@/components/studio/video-settings"
import { OverlaySettings } from "@/components/studio/overlay-settings"
import { CaptionSettings } from "@/components/studio/caption-settings"
import { PublishPanel } from "@/components/studio/publish-panel"

interface RemixResult {
  outputFile: string
  duration: number
}

function StudioContent() {
  const searchParams = useSearchParams()
  const { theme, toggleTheme } = useTheme()
  const videoFile = searchParams.get("file")
  const remixId = searchParams.get("remixId")

  // --- Estado general ---
  const [remixing, setRemixing] = useState(false)
  const [result, setResult] = useState<RemixResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const eventSourceRef = useRef<EventSource | null>(null)

  // --- Assets ---
  const [logoFile, setLogoFile] = useState<string | null>(null)
  const [reactionFile, setReactionFile] = useState<string | null>(null)
  const [musicFile, setMusicFile] = useState<string | null>(null)
  const [uploading, setUploading] = useState<string | null>(null)

  // --- Overlays ---
  const [wmPos, setWmPos] = useState("bottom-right")
  const [pipPos, setPipPos] = useState("bottom-left")
  const [pipSize, setPipSize] = useState(25)

  // --- Video ---
  const [aspectRatio, setAspectRatio] = useState("original")
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)

  // --- Captions ---
  const [captionsEnabled, setCaptionsEnabled] = useState(false)
  const [captionStyle, setCaptionStyle] = useState("white")
  const [captionText, setCaptionText] = useState("")

  // --- Music ---
  const [musicVolume, setMusicVolume] = useState(30)

  // --- Copy ---
  const [copyText, setCopyText] = useState("")
  const [generatingCopy, setGeneratingCopy] = useState(false)

  // --- Publish ---
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([])
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<{ results: { platform: string; status: string; error?: string }[] } | null>(null)

  // --- Handlers ---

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
    setProgress(0)

    // Cerrar conexión SSE previa si existe
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }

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

      // Conectar al stream de progreso del job
      const es = new EventSource(`/api/jobs/${data.jobId}/stream`)
      eventSourceRef.current = es

      es.onmessage = (e) => {
        try {
          const job = JSON.parse(e.data)
          setProgress(job.progress ?? 0)

          if (job.status === "done") {
            setResult(job.result)
            setRemixing(false)
            setProgress(100)
            es.close()
            eventSourceRef.current = null
          } else if (job.status === "failed") {
            setError(job.error || "Remix failed")
            setRemixing(false)
            es.close()
            eventSourceRef.current = null
          }
        } catch {
          // ignore parse errors
        }
      }

      es.onerror = async () => {
        es.close()
        eventSourceRef.current = null
        try {
          const check = await fetch(`/api/jobs/${data.jobId}`)
          const jobData = await check.json()
          const job = jobData.job
          if (check.ok && job?.status === "done") {
            setResult(job.result)
            setProgress(100)
            setRemixing(false)
            return
          }
          if (check.ok && job?.status === "failed") {
            setError(job.error || "Remix failed")
            setRemixing(false)
            return
          }
        } catch {
          // fallback below
        }
        setError("Conexión perdida con el servidor. Revisa el estado del remix recargando la página.")
        setRemixing(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remix failed")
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
        body: JSON.stringify({
          remixId: remixId ?? undefined,
          videoPath: result.outputFile,
          copy: copyText,
          platforms: selectedPlatforms,
        }),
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

  // --- Pantalla sin video ---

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

  // --- Studio ---

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">
                Remix
                <span className="bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent">
                  Studio
                </span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => toggleTheme()}
              aria-label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <Button
              size="sm"
              onClick={handleRemix}
              disabled={remixing}
              className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600"
            >
              {remixing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              {remixing ? `Remixeando ${progress}%` : "Remixear"}
            </Button>
          </div>
        </div>
      </header>

      {remixing && (
        <div className="h-1 w-full bg-border/40">
          <div
            className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Columna izquierda: Preview + Copy */}
          <div className="lg:col-span-2 space-y-6">
            <VideoPreview
              videoFile={videoFile}
              resultOutputFile={result?.outputFile ?? null}
            />
            <CopyEditor
              copyText={copyText}
              onChange={setCopyText}
              generating={generatingCopy}
              onGenerate={generateCopy}
            />
          </div>

          {/* Columna derecha: Controles */}
          <div className="space-y-6">
            <AssetsPanel
              logoFile={logoFile}
              reactionFile={reactionFile}
              musicFile={musicFile}
              uploading={uploading}
              onUpload={handleUpload}
              onRecordingComplete={setReactionFile}
            />

            <VideoSettings
              aspectRatio={aspectRatio}
              onChangeAspectRatio={setAspectRatio}
              trimStart={trimStart}
              onChangeTrimStart={setTrimStart}
              trimEnd={trimEnd}
              onChangeTrimEnd={setTrimEnd}
            />

            <OverlaySettings
              watermarkPosition={wmPos}
              onChangeWatermarkPosition={setWmPos}
              pipPosition={pipPos}
              onChangePipPosition={setPipPos}
              pipSize={pipSize}
              onChangePipSize={setPipSize}
              musicVolume={musicVolume}
              onChangeMusicVolume={setMusicVolume}
            />

            <CaptionSettings
              enabled={captionsEnabled}
              onToggle={() => setCaptionsEnabled(!captionsEnabled)}
              style={captionStyle}
              onChangeStyle={setCaptionStyle}
              text={captionText}
              onChangeText={setCaptionText}
            />

            <PublishPanel
              hasResult={!!result}
              platforms={selectedPlatforms}
              onChangePlatforms={setSelectedPlatforms}
              publishing={publishing}
              onPublish={handlePublish}
              results={publishResult?.results ?? null}
            />

            {error && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  )
}
