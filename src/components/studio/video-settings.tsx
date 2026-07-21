"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Clock, Crop } from "lucide-react"

interface VideoSettingsProps {
  aspectRatio: string
  onChangeAspectRatio: (ratio: string) => void
  trimStart: number
  onChangeTrimStart: (seconds: number) => void
  trimEnd: number
  onChangeTrimEnd: (seconds: number) => void
}

const ASPECT_OPTIONS = [
  { id: "original", label: "Original" },
  { id: "9:16", label: "9:16 (Reels/Shorts)" },
  { id: "16:9", label: "16:9 (YouTube)" },
  { id: "1:1", label: "1:1 (Feed IG)" },
  { id: "4:5", label: "4:5 (IG Portrait)" },
] as const

/**
 * Panel de configuración de video.
 * Relación de aspecto y recorte (trim).
 */
export function VideoSettings({
  aspectRatio,
  onChangeAspectRatio,
  trimStart,
  onChangeTrimStart,
  trimEnd,
  onChangeTrimEnd,
}: VideoSettingsProps) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <Crop className="h-4 w-4 text-purple-500" />
          Video
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Aspect ratio */}
        <div>
          <Label className="text-xs text-muted-foreground">Relación de aspecto</Label>
          <div className="mt-1.5 grid grid-cols-2 gap-1">
            {ASPECT_OPTIONS.map((a) => (
              <Button
                key={a.id}
                size="xs"
                variant={aspectRatio === a.id ? "default" : "outline"}
                onClick={() => onChangeAspectRatio(a.id)}
                className="text-[10px]"
              >
                {a.label}
              </Button>
            ))}
          </div>
        </div>

        <Separator />

        {/* Trim */}
        <div>
          <Label className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> Recorte
          </Label>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10px] text-muted-foreground mb-1">
                Inicio (s): {trimStart}
              </p>
              <input
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={trimStart}
                onChange={(e) => onChangeTrimStart(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground mb-1">
                Duración (s): {trimEnd || "Completo"}
              </p>
              <input
                type="range"
                min={0}
                max={60}
                step={1}
                value={trimEnd}
                onChange={(e) => onChangeTrimEnd(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
