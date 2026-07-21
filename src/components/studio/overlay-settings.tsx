"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Music } from "lucide-react"
import { PosGrid } from "@/components/studio/pos-grid"

interface OverlaySettingsProps {
  watermarkPosition: string
  onChangeWatermarkPosition: (pos: string) => void
  pipPosition: string
  onChangePipPosition: (pos: string) => void
  pipSize: number
  onChangePipSize: (size: number) => void
  musicVolume: number
  onChangeMusicVolume: (volume: number) => void
}

/**
 * Panel de configuración de overlays.
 * Posiciones de marca de agua y PIP, tamaño PIP, volumen de música.
 */
export function OverlaySettings({
  watermarkPosition,
  onChangeWatermarkPosition,
  pipPosition,
  onChangePipPosition,
  pipSize,
  onChangePipSize,
  musicVolume,
  onChangeMusicVolume,
}: OverlaySettingsProps) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-sm">Posiciones</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <PosGrid label="Marca de agua" value={watermarkPosition} onChange={onChangeWatermarkPosition} />
        
        <Separator />
        
        <PosGrid label="Video reacción (PIP)" value={pipPosition} onChange={onChangePipPosition} />
        
        <div>
          <Label className="text-xs text-muted-foreground">
            Tamaño PIP: {pipSize}%
          </Label>
          <input
            type="range"
            min={15}
            max={50}
            value={pipSize}
            onChange={(e) => onChangePipSize(parseInt(e.target.value))}
            className="mt-1.5 w-full"
          />
        </div>

        <Separator />

        <div>
          <Label className="text-xs text-muted-foreground flex items-center gap-1">
            <Music className="h-3 w-3" />
            Vol. música: {musicVolume}%
          </Label>
          <input
            type="range"
            min={0}
            max={100}
            value={musicVolume}
            onChange={(e) => onChangeMusicVolume(parseInt(e.target.value))}
            className="mt-1.5 w-full"
          />
        </div>
      </CardContent>
    </Card>
  )
}
