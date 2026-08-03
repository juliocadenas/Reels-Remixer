"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

import {
  ArrowRight,
  BarChart3,
  Camera,
  Clock,
  Download,
  DownloadCloud,
  Film,
  Globe,
  Loader2,
  Moon,
  Music,
  Scissors,
  Send,
  Share2,
  Sparkles,
  Sun,
  Video,
  Wand2,
} from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { UserMenu } from "@/components/user-menu"
import { useTheme } from "@/components/theme-provider"

interface VideoResult {
  remixId?: string
  filePath: string
  meta: {
    platform: string
    videoId: string | null
    title?: string
    duration?: number
    thumbnail?: string
    author?: string
  }
}

interface DownloadProgress {
  percent: number
  stage: string
  message?: string
}

const platforms = [
  { name: "Instagram", icon: Camera, color: "from-pink-500 to-purple-600" },
  { name: "TikTok", icon: Music, color: "from-black to-zinc-700" },
  { name: "YouTube", icon: Video, color: "from-red-500 to-rose-600" },
  { name: "LinkedIn", icon: Globe, color: "from-blue-600 to-blue-800" },
]

const steps = [
  {
    icon: Globe,
    title: "Pega el link",
    desc: "URL de cualquier reel, short o video social",
  },
  {
    icon: Scissors,
    title: "Remixea",
    desc: "Recorta, cambia música, edita al instante",
  },
  {
    icon: Share2,
    title: "Publica en todas",
    desc: "Una publicación, múltiples plataformas",
  },
]

export default function Home() {
  const router = useRouter()
  const { theme, toggleTheme } = useTheme()
  const [url, setUrl] = useState("")
  const [downloading, setDownloading] = useState(false)
  const [result, setResult] = useState<VideoResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<DownloadProgress | null>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    return () => eventSourceRef.current?.close()
  }, [])

  async function pollJob(jobId: string, remixId?: string) {
    try {
      const res = await fetch(`/api/jobs/${jobId}`)
      if (!res.ok) {
        setError("Se perdió la conexión con la descarga. Intenta de nuevo.")
        return
      }
      const data = await res.json()
      if (data.job?.status === "done") {
        setResult({ ...(data.job.result ?? {}), remixId })
      } else if (data.job?.status === "failed") {
        setError(data.job.error || "Error en la descarga")
      } else {
        setError("La descarga sigue en curso. Revisa tu Historial en un momento.")
      }
    } catch {
      setError("Se perdió la conexión con la descarga. Intenta de nuevo.")
    }
  }

  function waitForDownload(jobId: string, remixId?: string) {
    return new Promise<void>((resolve) => {
      const es = new EventSource(`/api/jobs/${jobId}/stream`)
      eventSourceRef.current = es

      es.onmessage = (event) => {
        const data = JSON.parse(event.data)
        if (data.status === "processing" && data.progress) {
          setProgress(data.progress)
        } else if (data.status === "done") {
          es.close()
          eventSourceRef.current = null
          setResult({ ...(data.result ?? {}), remixId })
          resolve()
        } else if (data.status === "failed") {
          es.close()
          eventSourceRef.current = null
          setError(data.error || "Error en la descarga")
          resolve()
        }
      }

      es.onerror = () => {
        es.close()
        eventSourceRef.current = null
        pollJob(jobId, remixId).then(resolve)
      }
    })
  }

  async function handleDownload() {
    if (!url.trim()) return

    setDownloading(true)
    setError(null)
    setResult(null)
    setProgress(null)

    try {
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), async: true }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Error al descargar")
      }

      if (data.async && data.jobId) {
        await waitForDownload(data.jobId, data.remixId)
        return
      }

      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Fondo gradiente animado */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 -right-40 h-[500px] w-[500px] animate-float rounded-full bg-gradient-to-br from-purple-500/30 via-pink-500/20 to-transparent blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-[400px] w-[400px] animate-float rounded-full bg-gradient-to-tr from-cyan-400/20 via-blue-500/20 to-transparent blur-3xl [animation-delay:2s]" />
        <div className="absolute left-1/2 top-1/3 h-[600px] w-[600px] -translate-x-1/2 animate-gradient rounded-full bg-gradient-to-r from-violet-500/10 via-fuchsia-500/10 to-cyan-500/10 blur-3xl" />
      </div>

      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">
              Agenzy
            </span>
          </div>
          <nav className="hidden items-center gap-6 md:flex">
            <a href="#how" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Cómo funciona
            </a>
            <a href="#features" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Features
            </a>
            <Link href="/dashboard" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/history" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Historial
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/history" className="hidden sm:block">
              <Button size="sm" variant="outline" className="gap-2">
                <Clock className="h-4 w-4" />
                Historial
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => toggleTheme()}
              aria-label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative mx-auto max-w-7xl px-4 pt-24 pb-16 sm:px-6 sm:pt-32 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="outline" className="mb-6 border-purple-500/30 bg-purple-500/10 px-4 py-1.5 text-purple-600 dark:text-purple-400">
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Agenzy — Marketing Suite para tu agencia
            </Badge>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Estrategia, contenido y publicación
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500">
                todo desde un solo lugar
              </span>
            </h1>

            <p className="mt-6 text-lg text-muted-foreground sm:text-xl">
              Gestiona múltiples clientes, clona estrategias con IA, planifica contenido semanal
              <br />
              y publica en todas las redes desde un solo panel.
            </p>

            {/* Input URL */}
            <div className="mx-auto mt-10 max-w-xl">
              <div className="relative">
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500 p-[1.5px]">
                  <div className="h-full w-full rounded-2xl bg-background" />
                </div>
                <div className="relative flex items-center gap-2 rounded-xl bg-background p-2 pl-4">
                  <Globe className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <Input
                    type="url"
                    placeholder="Pega el link del reel, short o video..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleDownload()}
                    className="border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0"
                  />
                  <Button
                    size="lg"
                    onClick={handleDownload}
                    disabled={downloading || !url.trim()}
                    className="shrink-0 gap-2 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 disabled:opacity-60"
                  >
                    {downloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <DownloadCloud className="h-4 w-4" />
                    )}
                    {downloading ? "Descargando..." : "Descargar"}
                  </Button>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Soporta Instagram Reels, TikTok, YouTube Shorts y más
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="mx-auto mt-6 max-w-xl rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            )}

            {/* Progreso de descarga */}
            {downloading && progress && (
              <div className="mx-auto mt-6 max-w-xl">
                <div className="rounded-xl border border-border/50 bg-card/50 p-4 text-left backdrop-blur-sm">
                  <div className="mb-2 flex items-center justify-between gap-4">
                    <span className="truncate text-sm text-muted-foreground">
                      {progress.message ?? "Descargando..."}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-foreground">
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Resultado */}
            {result && (
              <div className="mx-auto mt-8 max-w-2xl">
                <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                          <DownloadCloud className="h-6 w-6 text-purple-500" />
                        </div>
                        <div className="text-left">
                          <CardTitle className="text-base">
                            {result.meta.title || "Video descargado"}
                          </CardTitle>
                          <CardDescription>
                            {result.meta.author && `${result.meta.author} · `}
                            {result.meta.duration && `${result.meta.duration}s`}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge variant="secondary" className="capitalize">
                        {result.meta.platform}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {result.filePath.endsWith(".mp4") ? (
                      <video
                        src={`/api/media/${result.filePath}`}
                        controls
                        className="w-full rounded-lg"
                        style={{ maxHeight: 400 }}
                      />
                    ) : (
                      result.meta.thumbnail && (
                        <Image
                          src={result.meta.thumbnail}
                          alt={result.meta.title || ""}
                          width={640}
                          height={360}
                          className="w-full rounded-lg"
                          unoptimized
                        />
                      )
                    )}
                  </CardContent>
                  <div className="px-(--card-spacing) pb-(--card-spacing)">
                    <Button
                      className="w-full gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600"
                      onClick={() => router.push(`/studio?file=${result.filePath}${result.remixId ? `&remixId=${result.remixId}` : ""}`)}
                    >
                      <Wand2 className="h-4 w-4" />
                      Ir al Remix Studio
                    </Button>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </section>

        {/* Plataformas */}
        <section className="border-t border-border/40 py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {platforms.map((p) => (
                <Badge
                  key={p.name}
                  variant="secondary"
                  className="gap-1.5 px-3 py-1.5 text-xs"
                >
                  <p.icon className="h-3.5 w-3.5" />
                  {p.name}
                </Badge>
              ))}
            </div>
          </div>
        </section>

        {/* Cómo funciona */}
        <section id="how" className="border-t border-border/40 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">
                Así de simple
              </h2>
              <p className="mt-3 text-muted-foreground">
                Tres pasos para convertir cualquier video en contenido multiplataforma
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {steps.map((step, i) => (
                <Card key={step.title} className="relative border-border/50 bg-card/50 backdrop-blur-sm">
                  <CardHeader>
                    <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                      <step.icon className="h-6 w-6 text-purple-500" />
                    </div>
                    <CardTitle className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      {step.title}
                    </CardTitle>
                    <CardDescription>{step.desc}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t border-border/40 bg-gradient-to-b from-background via-purple-500/5 to-background py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">
                Todo lo que necesitas
              </h2>
              <p className="mt-3 text-muted-foreground">
                Herramientas profesionales para creadores de contenido
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: Download, title: "Descarga en HD", desc: "Video y audio en máxima calidad desde cualquier plataforma" },
                { icon: Scissors, title: "Editor inteligente", desc: "Recorta, ajusta duración y cambia la relación de aspecto" },
                { icon: Music, title: "Biblioteca musical", desc: "Accede a pistas libres de derechos para tus remixes" },
                { icon: Film, title: "Auto-captions", desc: "Subtítulos automáticos con estilos personalizables" },
                { icon: Send, title: "Publicación directa", desc: "Programa y publica directo a todas tus redes" },
                { icon: BarChart3, title: "Analíticas", desc: "Mide el rendimiento de cada publicación" },
              ].map((f) => (
                <Card key={f.title} className="group border-border/50 bg-card/50 backdrop-blur-sm transition-all hover:border-purple-500/30 hover:shadow-lg hover:shadow-purple-500/5">
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20 transition-colors group-hover:from-purple-500/30 group-hover:to-pink-500/30">
                      <f.icon className="h-5 w-5 text-purple-500" />
                    </div>
                    <CardTitle className="text-base">{f.title}</CardTitle>
                    <CardDescription>{f.desc}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border/40 py-20">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-cyan-500/10 p-1">
              <div className="rounded-2xl bg-background p-8 sm:p-12">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  ¿Listo para empezar?
                </h2>
                <p className="mx-auto mt-4 max-w-md text-muted-foreground">
                  Pega tu primer link y descubre lo fácil que es crear contenido que funciona.
                </p>
                <div className="mt-8 flex items-center justify-center gap-4">
                  <Button size="lg" className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600">
                    <ArrowRight className="h-4 w-4" />
                    Probar ahora
                  </Button>
                  <Button size="lg" variant="outline">
                    Ver demo
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-purple-500" />
            <span>Agenzy — Marketing Suite para agencias</span>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground">Dashboard</Link>
            <Link href="/studio" className="hover:text-foreground">Remix Studio</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
