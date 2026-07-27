"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useClient } from "@/lib/client-store"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react"

type Step = "analyze" | "review" | "blueprint"

interface Pillar {
  name: string
  description: string
  evidence?: string
}

interface Analysis {
  tone?: string
  estimatedCadence?: string
  pillars?: Pillar[]
  hooks?: string[]
  contentMix?: Record<string, number>
  gaps?: string[]
  handles?: { handle?: string }
  handle?: string
}

interface Blueprint {
  pillars: Pillar[]
  estimatedCadence?: string
  cadence?: { recommended: number; perWeek: string; bestDays: string[] }
  tone: string
  hooks: string[]
  ctas: string[]
  contentMix: Record<string, number>
  topics: string[]
  strengths?: string[]
  gaps: string[]
  hashtagStrategy?: string
  adaptationNotes?: string
}

export function StrategyWizard() {
  const { currentClient } = useClient()
  const [step, setStep] = useState<Step>("analyze")
  const [url, setUrl] = useState("")
  const [platform, setPlatform] = useState("instagram")
  const [analyzing, setAnalyzing] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null)
  const [error, setError] = useState<string | null>(null)

  function detectPlatform(u: string): string {
    if (u.includes("tiktok.com")) return "tiktok"
    if (u.includes("youtube.com") || u.includes("youtu.be")) return "youtube"
    if (u.includes("linkedin.com")) return "linkedin"
    return "instagram"
  }

  function extractHandle(u: string, p: string): string {
    try {
      const urlObj = new URL(u)
      const parts = urlObj.pathname.split("/").filter(Boolean)
      if (p === "instagram" || p === "tiktok") return parts[0]?.replace("@", "") || u
      if (p === "youtube") return parts[0]?.replace("@", "") || u
      if (p === "linkedin") return parts[0]?.replace("@", "") || u
      return u
    } catch {
      return u.replace("@", "").trim()
    }
  }

  async function handleAnalyze() {
    if (!url.trim()) return
    setAnalyzing(true)
    setError(null)
    const detected = detectPlatform(url)
    const handle = extractHandle(url, detected)
    setPlatform(detected)

    try {
      const res = await fetch("/api/strategy/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, platform: detected }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setAnalysis(data.analysis)
      setStep("review")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error analyzing")
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleGenerateBlueprint() {
    if (!currentClient || !analysis) return
    setGenerating(true)
    setError(null)

    try {
      const res = await fetch("/api/strategy/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: currentClient.id,
          competitorHandle: (analysis.handles as { handle?: string } | undefined)?.handle || (analysis.handle as string) || extractHandle(url, platform),
          competitorPlatform: platform,
          niche: currentClient.niche || "general",
          analysis,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setBlueprint(data.blueprint)
      setStep("blueprint")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error generating blueprint")
    } finally {
      setGenerating(false)
    }
  }

  const steps = [
    { id: "analyze" as Step, label: "Analizar", icon: Globe },
    { id: "review" as Step, label: "Revisar", icon: Target },
    { id: "blueprint" as Step, label: "Blueprint", icon: Sparkles },
  ]

  return (
    <div className="space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-2">
        {steps.map((s, i) => {
          const isActive = step === s.id
          const isDone = steps.findIndex((x) => x.id === step) > i
          return (
            <div key={s.id} className="flex items-center gap-2">
              <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                isActive ? "bg-gradient-to-br from-purple-500 to-pink-500 text-white" :
                isDone ? "bg-emerald-500 text-white" :
                "bg-muted text-muted-foreground"
              }`}>
                {isDone ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <span className={`text-sm ${isActive ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                {s.label}
              </span>
              {i < steps.length - 1 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
            </div>
          )
        })}
      </div>

      {/* Step 1: Analyze */}
      {step === "analyze" && (
        <Card className="border-border/50 bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-purple-500" />
              Analizar competidor
            </CardTitle>
            <CardDescription>
              Pega la URL del perfil del competidor para analizar su estrategia
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-purple-500/20 via-pink-500/20 to-cyan-500/20 p-[1.5px]">
                <div className="h-full w-full rounded-2xl bg-background" />
              </div>
              <div className="relative flex items-center gap-2 rounded-xl bg-background p-2 pl-4">
                <Globe className="h-5 w-5 shrink-0 text-muted-foreground" />
                <Input
                  type="url"
                  placeholder="@usuario o URL del perfil (Instagram, TikTok, YouTube...)"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
                  className="border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
                />
                <Button
                  size="sm"
                  onClick={handleAnalyze}
                  disabled={analyzing || !url.trim()}
                  className="shrink-0 gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white"
                >
                  {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
                  {analyzing ? "Analizando..." : "Analizar"}
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Soporta Instagram, TikTok, YouTube y LinkedIn</p>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Review */}
      {step === "review" && analysis && (
        <Card className="border-border/50 bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-purple-500" />
              Análisis de {(analysis.handles as { handle?: string } | undefined)?.handle || url}
            </CardTitle>
            <CardDescription>
              Revisa el análisis y genera un blueprint adaptado a {currentClient?.name || "tu cliente"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Tone & cadence */}
            <div className="flex flex-wrap gap-2">
              {analysis.tone && <Badge variant="secondary">{analysis.tone}</Badge>}
              {analysis.estimatedCadence && (
                <Badge variant="outline" className="gap-1">
                  <TrendingUp className="h-3 w-3" />{analysis.estimatedCadence}
                </Badge>
              )}
            </div>

            {/* Pillars */}
            {analysis.pillars && analysis.pillars.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">Pilares de contenido</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {analysis.pillars.map((p: Pillar, i: number) => (
                    <div key={i} className="rounded-lg border border-border/50 bg-background p-3">
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Hooks */}
            {analysis.hooks && analysis.hooks.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">Hooks detectados</p>
                <div className="flex flex-wrap gap-2">
                  {analysis.hooks.map((h: string, i: number) => (
                    <Badge key={i} variant="outline" className="text-xs">
                      &quot;{h}&quot;
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Content mix */}
            {analysis.contentMix && Object.keys(analysis.contentMix).length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">Mix de contenido</p>
                <div className="flex gap-3">
                {Object.entries(analysis.contentMix as Record<string, number>).map(([key, val]) => (
                  <div key={key} className="flex items-center gap-1.5 text-xs">
                    <span className="capitalize text-muted-foreground">{key}:</span>
                    <span className="font-medium">{val}%</span>
                  </div>
                ))}
                </div>
              </div>
            )}

            {/* Gaps */}
            {analysis.gaps && analysis.gaps.length > 0 && (
              <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                <p className="mb-1 text-sm font-medium text-amber-600">Oportunidades detectadas</p>
                <ul className="list-disc pl-4 text-xs text-muted-foreground">
                  {analysis.gaps.map((g: string, i: number) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button variant="outline" onClick={() => setStep("analyze")} className="gap-2">
                <ArrowLeft className="h-4 w-4" /> Volver
              </Button>
              <Button
                onClick={handleGenerateBlueprint}
                disabled={generating || !currentClient}
                className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {generating ? "Generando..." : "Generar blueprint"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Blueprint */}
      {step === "blueprint" && blueprint && (
        <div className="space-y-4">
          <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/20">
                  <Check className="h-5 w-5 text-emerald-500" />
                </div>
                <div>
                  <CardTitle>Blueprint generado</CardTitle>
                  <CardDescription>
                    Estrategia adaptada para {currentClient?.name}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* Pillars */}
          {blueprint.pillars && blueprint.pillars.length > 0 && (
            <Card className="border-border/50 bg-card/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Target className="h-4 w-4 text-purple-500" />
                  Pilares de contenido
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  {blueprint.pillars.map((p, i) => (
                    <div key={i} className="rounded-lg border border-border/50 bg-background p-4">
                      <div className="mb-1 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-xs font-bold text-purple-600">
                        {i + 1}
                      </div>
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Cadence & Tone */}
          <div className="grid gap-4 sm:grid-cols-2">
            {(blueprint.cadence || blueprint.estimatedCadence) && (
              <Card className="border-border/50 bg-card/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <TrendingUp className="h-4 w-4 text-blue-500" />
                    Cadencia recomendada
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-bold">
                    {blueprint.cadence?.recommended || blueprint.estimatedCadence || "—"}
                  </p>
                  {blueprint.cadence?.bestDays && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Mejores días: {blueprint.cadence.bestDays.join(", ")}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
            <Card className="border-border/50 bg-card/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-purple-500" />
                  Tono de voz
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-base font-medium">{blueprint.tone || "—"}</p>
              </CardContent>
            </Card>
          </div>

          {/* Hooks & CTAs */}
          <Card className="border-border/50 bg-card/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-purple-500" />
                Hooks y CTAs
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Hooks</p>
                {blueprint.hooks?.map((h, i) => (
                  <div key={i} className="mb-1 rounded-md bg-background px-3 py-1.5 text-xs">
                    &quot;{h}&quot;
                  </div>
                ))}
              </div>
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">CTAs</p>
                {blueprint.ctas?.map((c, i) => (
                  <div key={i} className="mb-1 rounded-md bg-background px-3 py-1.5 text-xs">
                    {c}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Content Mix */}
          {blueprint.contentMix && Object.keys(blueprint.contentMix).length > 0 && (
            <Card className="border-border/50 bg-card/50">
              <CardHeader>
                <CardTitle className="text-sm">Mix de contenido</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(blueprint.contentMix as Record<string, number>).map(([key, val]) => (
                    <div key={key} className="flex items-center gap-3">
                      <span className="w-28 text-xs capitalize text-muted-foreground">{key}</span>
                      <div className="flex-1 rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-gradient-to-r from-purple-500 to-pink-500"
                          style={{ width: `${val}%` }}
                        />
                      </div>
                      <span className="w-8 text-right text-xs font-medium">{val}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Gaps */}
          {blueprint.gaps && blueprint.gaps.length > 0 && (
            <Card className="border-amber-500/20 bg-card/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm text-amber-600">
                  <Target className="h-4 w-4" />
                  Oportunidades
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-4 text-sm text-muted-foreground">
                  {blueprint.gaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => { setStep("analyze"); setBlueprint(null); setAnalysis(null) }} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Nuevo análisis
            </Button>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {!currentClient && (
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-4 text-sm text-amber-600">
            Selecciona un cliente desde el switcher para generar una estrategia.
          </CardContent>
        </Card>
      )}
    </div>
  )
}
