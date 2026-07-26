"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Play } from "lucide-react"

interface VideoPreviewProps {
  /** Ruta del video original */
  videoFile: string | null
  /** Ruta del video remixeado (resultado) */
  resultOutputFile: string | null
}

/**
 * Panel de vista previa de video.
 * Muestra el video original o el resultado del remix.
 */
export function VideoPreview({ videoFile, resultOutputFile }: VideoPreviewProps) {
  const src = resultOutputFile
    ? `/api/media/${resultOutputFile}`
    : videoFile
      ? `/api/media/${videoFile}`
      : null

  if (!src) return null

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Play className="h-5 w-5 text-purple-500" />
          Vista previa
        </CardTitle>
      </CardHeader>
      <CardContent>
        <video
          key={src}
          src={src}
          controls
          className="w-full rounded-lg"
          style={{ maxHeight: 500 }}
        />
      </CardContent>
    </Card>
  )
}
