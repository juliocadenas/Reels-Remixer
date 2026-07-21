"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Copy, Loader2, Sparkles, Check, ChevronDown } from "lucide-react"

interface CopyEditorProps {
  copyText: string
  onChange: (text: string) => void
  generating: boolean
  onGenerate: (source: string) => void
}

const COPY_TEMPLATES = [
  { id: "reaction-simple", label: "Reacción" },
  { id: "afiliado-beneficio", label: "Afiliado" },
  { id: "curiosidad", label: "Curiosidad" },
  { id: "testimonial", label: "Testimonial" },
] as const

const AI_MODELS = [
  { id: "ollama/llama3.1:70b", label: "Llama 3.1 70B (NAB9)", provider: "local" },
  { id: "openai/gpt-4o-mini", label: "GPT-4o Mini", provider: "cloud" },
  { id: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet", provider: "cloud" },
]

interface Variant {
  id: string
  hook?: string
  fullScript?: string
}

export function CopyEditor({ copyText, onChange, generating, onGenerate }: CopyEditorProps) {
  const [selectedModel, setSelectedModel] = useState(AI_MODELS[0].id)
  const [showModels, setShowModels] = useState(false)
  const [variants, setVariants] = useState<Variant[]>([])
  const [variantsLoading, setVariantsLoading] = useState(false)

  async function generateVariants() {
    setVariantsLoading(true)
    try {
      const res = await fetch("/api/ai/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: copyText || "Contenido viral para marketing",
          platform: "instagram",
          model: selectedModel,
          variations: 3,
        }),
      })
      const data = await res.json()
      if (data.scripts) {
        setVariants(data.scripts)
      }
    } catch (err) {
      console.error("Error generando variantes:", err)
    } finally {
      setVariantsLoading(false)
    }
  }

  function selectVariant(variant: Variant) {
    onChange(variant.fullScript || variant.hook || "")
    setVariants([])
  }

  const currentModel = AI_MODELS.find((m) => m.id === selectedModel) || AI_MODELS[0]

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Copy className="h-5 w-5 text-purple-500" />
          Copy para publicación
        </CardTitle>
        <CardDescription>Elige plantilla, escribe manualmente o genera con IA</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* AI Model selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowModels(!showModels)}
            className="flex w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-purple-500/30"
          >
            <Sparkles className="h-3 w-3 text-purple-500" />
            <span className="flex-1 text-left">{currentModel.label}</span>
            <ChevronDown className="h-3 w-3" />
          </button>
          {showModels && (
            <div className="absolute left-0 right-0 top-full z-10 mt-1 rounded-lg border border-border bg-popover p-1 shadow-lg">
              {AI_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setSelectedModel(m.id); setShowModels(false) }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted ${selectedModel === m.id ? "bg-muted font-medium" : ""}`}
                >
                  <span>{m.label}</span>
                  {selectedModel === m.id && <Check className="ml-auto h-3 w-3 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2">
          <Button
            size="xs"
            variant="outline"
            onClick={() => onGenerate("ai")}
            disabled={generating}
            className="gap-1.5 border-purple-500/30 text-purple-600 hover:bg-purple-500/10"
          >
            {generating ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            Sugerir con IA
          </Button>

          <Button
            size="xs"
            variant="outline"
            onClick={generateVariants}
            disabled={variantsLoading}
            className="gap-1.5"
          >
            {variantsLoading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            3 variantes
          </Button>

          {COPY_TEMPLATES.map((t) => (
            <Button
              key={t.id}
              size="xs"
              variant="outline"
              onClick={() => onGenerate(t.id)}
              className="gap-1.5 capitalize"
            >
              {t.label}
            </Button>
          ))}
        </div>

        {/* Variants panel */}
        {variants.length > 0 && (
          <div className="space-y-2 rounded-lg border border-purple-500/20 bg-purple-500/5 p-3">
            <p className="text-xs font-medium text-purple-600">Selecciona una variante:</p>
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => selectVariant(v)}
                className="w-full rounded-lg border border-border/50 bg-background p-2 text-left text-xs transition-colors hover:border-purple-500/30 hover:bg-purple-500/5"
              >
                <span className="line-clamp-2">{v.fullScript || v.hook || "Sin contenido"}</span>
              </button>
            ))}
          </div>
        )}

        {/* Textarea */}
        <textarea
          value={copyText}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Escribe aquí el copy o genera con IA arriba..."
          rows={5}
          className="min-h-[120px] w-full rounded-lg border border-border bg-background p-3 text-sm focus:border-purple-500/50 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
        />
      </CardContent>
    </Card>
  )
}
