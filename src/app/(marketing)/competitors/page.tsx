"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useClient } from "@/lib/client-store"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Plus,
  Trash2,
  Loader2,
  Search,
  AtSign,
  Globe,
  Music2,
  Building2,
  ExternalLink,
} from "lucide-react"

interface Competitor {
  id: string
  handle: string
  platform: string
  lastSync: string | null
  snapshot: Record<string, unknown> | null
}

const platformIcon: Record<string, typeof AtSign> = {
  instagram: AtSign,
  youtube: Globe,
  tiktok: Music2,
  linkedin: Building2,
}

export default function CompetitorsPage() {
  const { currentClient } = useClient()
  const [competitors, setCompetitors] = useState<Competitor[]>([])
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [newHandle, setNewHandle] = useState("")
  const [newPlatform, setNewPlatform] = useState("instagram")
  const [creating, setCreating] = useState(false)

  const [viewSnapshot, setViewSnapshot] = useState<Competitor | null>(null)

  async function load() {
    if (!currentClient) return
    setLoading(true)
    try {
      const res = await fetch(`/api/competitors?clientId=${currentClient.id}`)
      const data = await res.json()
      setCompetitors(data.competitors ?? [])
    } catch {
      setError("Error cargando competidores")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [currentClient]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!currentClient || !newHandle.trim()) return
    setCreating(true)
    setError(null)
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: currentClient.id,
          handle: newHandle.trim().replace(/^@/, ""),
          platform: newPlatform,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setNewHandle("")
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando competidor")
    } finally {
      setCreating(false)
    }
  }

  async function handleAnalyze(id: string, handle: string, platform: string) {
    setAnalyzing(id)
    setError(null)
    try {
      const res = await fetch("/api/strategy/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, platform }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      const update = await fetch(`/api/competitors/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshot: data.analysis }),
      })
      if (!update.ok) throw new Error("No se pudo guardar el análisis")
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error analizando")
    } finally {
      setAnalyzing(null)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este competidor?")) return
    try {
      const res = await fetch(`/api/competitors/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Error eliminando")
      setCompetitors((prev) => prev.filter((c) => c.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando")
    }
  }

  if (!currentClient) {
    return (
      <div className="p-6">
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-4 text-sm text-amber-600">
            Selecciona un cliente para gestionar sus competidores.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Competidores</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Monitorea handles competidores y analiza su estrategia con IA.
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-sm">Añadir competidor</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="handle">Handle (sin @)</Label>
              <Input
                id="handle"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="ej: garyvee"
                disabled={creating}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="platform">Plataforma</Label>
              <select
                id="platform"
                value={newPlatform}
                onChange={(e) => setNewPlatform(e.target.value)}
                disabled={creating}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="linkedin">LinkedIn</option>
              </select>
            </div>
            <Button type="submit" disabled={creating || !newHandle.trim()}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Añadir
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-3">
        {loading && competitors.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando…
          </div>
        ) : competitors.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-12 text-center">
              <Search className="h-6 w-6 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                Sin competidores monitoriados todavía.
              </p>
            </CardContent>
          </Card>
        ) : (
          competitors.map((c) => {
            const Icon = platformIcon[c.platform] ?? AtSign
            return (
              <Card key={c.id} className="border-border/50 bg-card/50">
                <CardContent className="flex flex-wrap items-center gap-3 p-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">@{c.handle}</span>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {c.platform}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {c.lastSync
                        ? `Actualizado ${new Date(c.lastSync).toLocaleDateString("es-ES")}`
                        : "Sin analizar todavía"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {c.snapshot && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setViewSnapshot(c)}
                      >
                        <ExternalLink className="h-3 w-3" />
                        Ver análisis
                      </Button>
                    )}
                    <Button
                      size="xs"
                      onClick={() => handleAnalyze(c.id, c.handle, c.platform)}
                      disabled={analyzing === c.id}
                    >
                      {analyzing === c.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Search className="h-3 w-3" />
                      )}
                      {c.snapshot ? "Re-analizar" : "Analizar"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDelete(c.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      <Dialog open={!!viewSnapshot} onOpenChange={(o) => !o && setViewSnapshot(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Análisis de @{viewSnapshot?.handle}
            </DialogTitle>
          </DialogHeader>
          {viewSnapshot?.snapshot && (
            <div className="max-h-[60vh] overflow-y-auto">
              <SnapshotView snapshot={viewSnapshot.snapshot} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SnapshotView({ snapshot }: { snapshot: Record<string, unknown> }) {
  const pillars = (snapshot.pillars as Array<{ name: string; description: string; evidence?: string }>) ?? []
  const hooks = (snapshot.hooks as string[]) ?? []
  const ctas = (snapshot.ctas as string[]) ?? []
  const topics = (snapshot.topics as string[]) ?? []
  const strengths = (snapshot.strengths as string[]) ?? []
  const gaps = (snapshot.gaps as string[]) ?? []
  const mix = (snapshot.contentMix as Record<string, number>) ?? {}
  const tone = typeof snapshot.tone === "string" ? snapshot.tone : null
  const cadence = typeof snapshot.estimatedCadence === "string" ? snapshot.estimatedCadence : null

  return (
    <div className="space-y-4 text-sm">
      {tone && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Tono de voz
          </h4>
          <p className="text-foreground/90">{tone}</p>
        </div>
      )}
      {cadence && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Cadencia estimada
          </h4>
          <p>{cadence}</p>
        </div>
      )}
      {pillars.length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Pilares de contenido
          </h4>
          <ul className="ml-4 list-disc space-y-1">
            {pillars.map((p, i) => (
              <li key={i}>
                <strong>{p.name}</strong>: {p.description}
              </li>
            ))}
          </ul>
        </div>
      )}
      {Object.keys(mix).length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Mix de contenido
          </h4>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted">
            {Object.entries(mix).map(([k, v]) => (
              <div
                key={k}
                style={{ width: `${v}%` }}
                className="bg-primary"
                title={`${k}: ${v}%`}
              />
            ))}
          </div>
          <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {Object.entries(mix).map(([k, v]) => (
              <span key={k}>
                {k}: <strong>{v}%</strong>
              </span>
            ))}
          </div>
        </div>
      )}
      {hooks.length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Hooks recurrentes
          </h4>
          <ul className="ml-4 list-disc space-y-0.5 text-xs">
            {hooks.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
      {ctas.length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            CTAs
          </h4>
          <ul className="ml-4 list-disc space-y-0.5 text-xs">
            {ctas.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
      {topics.length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Temas principales
          </h4>
          <div className="flex flex-wrap gap-1">
            {topics.map((t, i) => (
              <Badge key={i} variant="outline" className="text-[10px]">
                {t}
              </Badge>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {strengths.length > 0 && (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-600">
              Fortalezas
            </h4>
            <ul className="ml-4 list-disc space-y-0.5 text-xs">
              {strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {gaps.length > 0 && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-600">
              Gaps / Oportunidades
            </h4>
            <ul className="ml-4 list-disc space-y-0.5 text-xs">
              {gaps.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
