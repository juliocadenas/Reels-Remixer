"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Mic2 } from "lucide-react"

interface CaptionSettingsProps {
  enabled: boolean
  onToggle: () => void
  style: string
  onChangeStyle: (style: string) => void
  text: string
  onChangeText: (text: string) => void
}

const CAPTION_STYLES = ["white", "yellow", "neon"] as const

/**
 * Panel de configuración de subtítulos.
 * Toggle activar/desactivar, selector de estilo y área de texto.
 */
export function CaptionSettings({
  enabled,
  onToggle,
  style,
  onChangeStyle,
  text,
  onChangeText,
}: CaptionSettingsProps) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <Mic2 className="h-4 w-4 text-purple-500" />
          Subtítulos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant={enabled ? "default" : "outline"}
            onClick={onToggle}
            className="gap-1.5"
          >
            <Mic2 className="h-3 w-3" />
            {enabled ? "Activado" : "Desactivado"}
          </Button>
          {enabled &&
            CAPTION_STYLES.map((s) => (
              <Button
                key={s}
                size="xs"
                variant={style === s ? "default" : "outline"}
                onClick={() => onChangeStyle(s)}
                className="text-[10px] capitalize"
              >
                {s}
              </Button>
            ))}
        </div>
        {enabled && (
          <>
            <textarea
              value={text}
              onChange={(e) => onChangeText(e.target.value)}
              placeholder="Escribe el texto para los subtítulos (se sincronizarán automáticamente)..."
              rows={4}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs focus:border-purple-500/50 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            {!text.trim() && (
              <p className="text-[11px] text-amber-500">
                Escribe el texto: sin texto, el remix no incluirá subtítulos.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
