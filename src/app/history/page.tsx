"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Clock, Download, Film, Globe, Sparkles, Video, Wand2, LogIn, Loader2, Sun, Moon } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

import { useTheme } from "@/components/theme-provider"

interface SocialPostSummary {
  id: string
  platform: string
  status: string
}

interface RemixEntry {
  id: string
  sourceUrl: string
  platform: string
  title: string | null
  status: string
  thumbnailUrl: string | null
  originalVideo: string | null
  remixedVideo: string | null
  createdAt: string
  socialPosts: SocialPostSummary[]
}

export default function HistoryPage() {
  const { theme, toggleTheme } = useTheme()
  const [entries, setEntries] = useState<RemixEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [authed, setAuthed] = useState(true)

  useEffect(() => {
    let active = true
    fetch("/api/history")
      .then(async (res) => {
        if (res.status === 401) {
          if (active) setAuthed(false)
          return null
        }
        return res.json()
      })
      .then((data) => {
        if (!active || !data) return
        setEntries(data.remixes ?? [])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (!authed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20">
          <LogIn className="h-7 w-7 text-purple-500" />
        </div>
        <h2 className="text-lg font-medium">Inicia sesión para ver tu historial</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Tus remixes y descargas se guardan en tu cuenta para que puedas acceder a ellos cuando quieras.
        </p>
        <div className="mt-2 flex gap-2">
          <Link href="/login">
            <Button className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white">
              <LogIn className="h-4 w-4" />Entrar
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="sm">Volver al inicio</Button>
          </Link>
        </div>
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
                <Clock className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">Historial</span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleTheme()}
            aria-label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Film className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h2 className="text-lg font-medium">No hay videos aún</h2>
            <p className="mt-1 text-sm text-muted-foreground">Los videos que descargues aparecerán aquí.</p>
            <Link href="/" className="mt-6">
              <Button className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                <Globe className="h-4 w-4" />Descargar un video
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{entries.length} video{entries.length !== 1 ? "s" : ""}</p>
            {entries.map((entry) => {
              const published = entry.socialPosts.filter((p) => p.status === "published").length
              return (
                <Card key={entry.id} className="border-border/50 bg-card/50 backdrop-blur-sm">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                          <Video className="h-5 w-5 text-purple-500" />
                        </div>
                        <div>
                          <CardTitle className="text-sm">{entry.title || "Video sin título"}</CardTitle>
                          <CardDescription className="text-xs">
                            {new Date(entry.createdAt).toLocaleString("es-ES")}
                          </CardDescription>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge variant="secondary" className="capitalize text-xs">{entry.platform}</Badge>
                        {entry.status !== "draft" && (
                          <Badge variant={published > 0 ? "default" : "outline"} className="text-xs capitalize">
                            {entry.status === "published" ? <Sparkles className="mr-1 h-3 w-3" /> : null}
                            {entry.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/?url=${encodeURIComponent(entry.sourceUrl)}`}>
                        <Button size="xs" variant="outline" className="gap-1.5">
                          <Download className="h-3 w-3" />URL
                        </Button>
                      </Link>
                      {entry.remixedVideo ? (
                        <Link href={`/studio?file=${entry.remixedVideo}&remixId=${entry.id}`}>
                          <Button size="xs" className="gap-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                            <Wand2 className="h-3 w-3" />Ver remix
                          </Button>
                        </Link>
                      ) : (
                        <Link href={`/studio?file=${entry.originalVideo ?? ""}&remixId=${entry.id}`}>
                          <Button size="xs" className="gap-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                            <Wand2 className="h-3 w-3" />Remixear
                          </Button>
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
