"use client"

import { useState } from "react"
import { Loader2, FlaskConical, Crown, Trash2, Copy, Check } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useClient } from "@/lib/client-store"

interface Variant {
  id: string
  variant: "A" | "B"
  content: string
  isWinner: boolean
  postedAt: string | null
  ctr: number | null
  impressions: number
  clicks: number
}

interface ABTestPanelProps {
  slotId: string
  topic: string
  platform?: string
  triggerClassName?: string
  onApplied?: (copy: string) => void
}

export function ABTestPanel({
  slotId,
  topic,
  platform = "instagram",
  triggerClassName,
  onApplied,
}: ABTestPanelProps) {
  const { currentClient } = useClient()
  const [open, setOpen] = useState(false)
  const [variants, setVariants] = useState<Variant[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [winnerApplied, setWinnerApplied] = useState<string | null>(null)

  async function loadVariants() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/ab-test/${slotId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setVariants(data.variants ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando variantes")
    } finally {
      setLoading(false)
    }
  }

  async function handleGenerate() {
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch("/api/ab-test/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId,
          topic,
          platform,
          niche: currentClient?.niche,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setVariants(data.variants ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error generando variantes")
    } finally {
      setGenerating(false)
    }
  }

  async function handleMarkWinner(variantId: string, applyToSlot = true) {
    setError(null)
    try {
      const res = await fetch(`/api/ab-test/${slotId}/winner`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, applyToSlot }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setVariants((prev) =>
        prev.map((v) => ({ ...v, isWinner: v.id === variantId })),
      )
      const winner = variants.find((v) => v.id === variantId)
      if (applyToSlot && winner) {
        setWinnerApplied(variantId)
        onApplied?.(winner.content)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error marcando ganador")
    }
  }

  async function handleClear() {
    if (!confirm("¿Borrar todas las variantes no publicadas?")) return
    setError(null)
    try {
      const res = await fetch(`/api/ab-test/${slotId}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setVariants((prev) => prev.filter((v) => v.postedAt !== null))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error borrando variantes")
    }
  }

  function handleCopy(variant: Variant) {
    navigator.clipboard.writeText(variant.content).then(() => {
      setCopied(variant.id)
      setTimeout(() => setCopied(null), 1500)
    })
  }

  function handleOpenChange(next: boolean) {
    if (next) void loadVariants()
    setOpen(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            className={triggerClassName}
            title="A/B test de copy"
          />
        }
      >
        <FlaskConical className="h-3 w-3" />
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-primary" />
            A/B Test de Copy
          </DialogTitle>
          <DialogDescription>
            Genera 2 variantes de copy con tonos distintos. Prueba ambas, mide cuál convierte y
            marca la ganadora.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={handleGenerate} disabled={generating || !topic}>
            {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" />}
            {variants.length > 0 ? "Regenerar variantes" : "Generar A/B"}
          </Button>
          {variants.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleClear}>
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar
            </Button>
          )}
          <span className="ml-auto text-xs text-muted-foreground">
            Tema: <span className="font-medium">{topic.slice(0, 60)}{topic.length > 60 ? "…" : ""}</span>
          </span>
        </div>

        {error && (
          <p className="mt-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {loading && variants.length === 0 && (
            <div className="col-span-2 flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Cargando variantes…
            </div>
          )}

          {!loading && variants.length === 0 && (
            <div className="col-span-2 rounded-lg border border-dashed border-border/50 p-8 text-center text-sm text-muted-foreground">
              Aún no hay variantes. Genera un par para empezar.
            </div>
          )}

          {variants.map((v) => (
            <div
              key={v.id}
              className={`relative flex flex-col gap-2 rounded-lg border p-3 text-sm transition-colors ${
                v.isWinner
                  ? "border-primary/50 bg-primary/5"
                  : "border-border/50 bg-card/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <Badge variant={v.variant === "A" ? "default" : "secondary"}>
                  Variante {v.variant}
                </Badge>
                {v.isWinner && (
                  <Badge className="bg-amber-500/15 text-amber-600">
                    <Crown className="mr-1 h-3 w-3" />
                    Ganadora
                  </Badge>
                )}
                {v.postedAt && (
                  <Badge variant="outline" className="text-xs">
                    Publicada
                  </Badge>
                )}
              </div>

              <div className="min-h-[80px] whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">
                {v.content}
              </div>

              {v.postedAt && v.impressions > 0 && (
                <div className="rounded bg-muted/40 px-2 py-1 text-[11px] text-muted-foreground">
                  CTR: <strong>{((v.ctr ?? (v.clicks / v.impressions) * 100) || 0).toFixed(2)}%</strong>
                  {" · "}
                  {v.impressions.toLocaleString()} imp · {v.clicks.toLocaleString()} clicks
                </div>
              )}

              <div className="mt-auto flex items-center gap-1">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => handleCopy(v)}
                  disabled={!v.content}
                >
                  {copied === v.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied === v.id ? "Copiado" : "Copiar"}
                </Button>
                <Button
                  variant={v.isWinner ? "default" : "outline"}
                  size="xs"
                  onClick={() => handleMarkWinner(v.id)}
                  disabled={v.isWinner && winnerApplied === v.id}
                >
                  <Crown className="h-3 w-3" />
                  {v.isWinner ? "Ganadora" : "Marcar"}
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => handleMarkWinner(v.id, true)}
                  disabled={winnerApplied === v.id}
                  title="Aplicar al slot"
                >
                  Aplicar
                </Button>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
