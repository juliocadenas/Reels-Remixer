"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  AtSign,
  Globe,
  Music2,
  Building2,
  Trash2,
  ExternalLink,
  Calendar,
  Loader2,
  ArrowLeft,
} from "lucide-react"
import { SnapshotView } from "@/components/snapshot-view"

interface Competitor {
  id: string
  handle: string
  platform: string
  lastSync: string | null
  snapshot: Record<string, unknown> | null
}

const platformIcon: Record<string, React.ElementType> = {
  instagram: AtSign,
  youtube: Globe,
  tiktok: Music2,
  linkedin: Building2,
}

export default function CompetitorDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const [competitor, setCompetitor] = useState<Competitor | null>(null)
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadCompetitor()
  }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadCompetitor() {
    setLoading(true)
    try {
      const res = await fetch(`/api/competitors/${params.id}`)
      if (!res.ok) throw new Error("Competidor no encontrado")
      const data = await res.json()
      setCompetitor(data.competitor)
    } catch {
      setError("Error cargando competidor")
    } finally {
      setLoading(false)
    }
  }

  async function handleAnalyze() {
    if (!competitor) return
    setAnalyzing(true)
    setError(null)
    try {
      const res = await fetch("/api/strategy/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: competitor.handle,
          platform: competitor.platform,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Error analizando")

      await fetch(`/api/competitors/${competitor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshot: data.analysis }),
      })
      await loadCompetitor()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error analizando")
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleDelete() {
    if (!confirm("¿Eliminar este competidor?")) return
    setDeleting(true)
    setError(null)
    try {
      const res = await fetch(`/api/competitors/${params.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Error eliminando")
      router.push("/competidores")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando")
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando…
        </div>
      </div>
    )
  }

  if (error || !competitor) {
    return (
      <div className="p-6">
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error || "Competidor no encontrado"}
        </div>
      </div>
    )
  }

  const Icon = platformIcon[competitor.platform] ?? AtSign

  return (
    <div className="p-6">
      <Button
        variant="ghost"
        size="sm"
        className="mb-4"
        onClick={() => router.push("/competidores")}
      >
        <ArrowLeft className="h-4 w-4" />
        Volver
      </Button>

      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted">
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">@{competitor.handle}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="outline" className="capitalize">
              {competitor.platform}
            </Badge>
            {competitor.lastSync ? (
              <>
                <Calendar className="h-3 w-3" />
                <span>
                  Actualizado {new Date(competitor.lastSync).toLocaleString("es-ES")}
                </span>
              </>
            ) : (
              <span>Sin analizar todavía</span>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Análisis de estrategia IA</CardTitle>
            </CardHeader>
            <CardContent>
              <SnapshotView snapshot={competitor.snapshot} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Acciones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                className="w-full"
                onClick={handleAnalyze}
                disabled={analyzing}
              >
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                {competitor.snapshot ? "Re-analizar" : "Analizar"} con IA
              </Button>
              <Button
                variant="destructive"
                className="w-full"
                onClick={handleDelete}
                disabled={deleting}
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Eliminando…" : "Eliminar"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Enlace directo</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="break-all text-xs">
                /competidores/{competitor.id}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
