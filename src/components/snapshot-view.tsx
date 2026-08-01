import { Badge } from "./ui/badge"

interface Snapshot {
  pillars?: Array<{ name: string; description: string; evidence?: string }>
  hooks?: string[]
  ctas?: string[]
  topics?: string[]
  strengths?: string[]
  gaps?: string[]
  contentMix?: Record<string, number>
  tone?: unknown
  estimatedCadence?: unknown
}

export function SnapshotView({ snapshot }: { snapshot: Snapshot | null }) {
  if (!snapshot) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Sin análisis disponible todavía. Ejecuta el análisis con IA.
      </p>
    )
  }

  const pillars = snapshot.pillars ?? []
  const hooks = snapshot.hooks ?? []
  const ctas = snapshot.ctas ?? []
  const topics = snapshot.topics ?? []
  const strengths = snapshot.strengths ?? []
  const gaps = snapshot.gaps ?? []
  const mix = snapshot.contentMix ?? {}
  const tone = typeof snapshot.tone === "string" ? snapshot.tone : null
  const cadence =
    typeof snapshot.estimatedCadence === "string" ? snapshot.estimatedCadence : null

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
