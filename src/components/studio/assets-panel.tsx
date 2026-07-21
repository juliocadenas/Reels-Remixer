"use client"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Camera, Music, Upload } from "lucide-react"
import { AssetUpload, AssetUploadBtn } from "@/components/studio/asset-upload"
import { WebcamRecorder } from "@/components/webcam-recorder"

interface AssetsPanelProps {
  logoFile: string | null
  reactionFile: string | null
  musicFile: string | null
  uploading: string | null
  onUpload: (type: string, e: React.ChangeEvent<HTMLInputElement>) => void
  onRecordingComplete: (fileName: string) => void
}

/**
 * Panel de assets multimedia.
 * Permite subir logo/marca de agua, video de reacción y música de fondo.
 */
export function AssetsPanel({
  logoFile,
  reactionFile,
  musicFile,
  uploading,
  onUpload,
  onRecordingComplete,
}: AssetsPanelProps) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-sm">Assets</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Logo / Marca de agua */}
        <AssetUpload
          label="Logo / Marca de agua"
          accept="image/png,image/jpeg"
          icon={Camera}
          uploading={uploading === "logo"}
          file={logoFile}
          onUpload={(e) => onUpload("logo", e)}
        />

        {/* Video de reacción */}
        <div>
          <Label className="text-xs text-muted-foreground">Video de reacción</Label>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <AssetUploadBtn
              accept="video/mp4,video/webm"
              icon={Upload}
              label={reactionFile ? "Cambiar" : "Subir video"}
              uploading={uploading === "reaction"}
              onUpload={(e) => onUpload("reaction", e)}
            />
            <WebcamRecorder onRecordingComplete={onRecordingComplete} />
            {reactionFile && (
              <Badge variant="secondary" className="text-xs">
                Listo
              </Badge>
            )}
          </div>
        </div>

        {/* Música de fondo */}
        <AssetUpload
          label="Música de fondo"
          accept="audio/mpeg,audio/mp3,audio/wav"
          icon={Music}
          uploading={uploading === "music"}
          file={musicFile}
          onUpload={(e) => onUpload("music", e)}
        />
      </CardContent>
    </Card>
  )
}
