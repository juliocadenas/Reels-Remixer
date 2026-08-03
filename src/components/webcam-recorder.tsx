"use client"

import { Button } from "@/components/ui/button"
import { Camera, Loader2, StopCircle, Video, VideoOff } from "lucide-react"
import { useRef, useState, useEffect, useMemo } from "react"

interface WebcamRecorderProps {
  onRecordingComplete: (fileName: string) => void
}

export function WebcamRecorder({ onRecordingComplete }: WebcamRecorderProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const [stream, setStream] = useState<MediaStream | null>(null)
  const [recording, setRecording] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function startCamera() {
    setError(null)
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: true,
      })
      setStream(s)
      setCameraActive(true)
    } catch {
      setError("No se pudo acceder a la cámara. Permiso denegado o cámara no disponible.")
    }
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop())
      setStream(null)
      setCameraActive(false)
    }
    setRecordedBlob(null)
    setRecording(false)
  }

  function startRecording() {
    if (!stream) return
    chunksRef.current = []
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9,opus" })
    mediaRecorderRef.current = recorder

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "video/webm" })
      setRecordedBlob(blob)
    }

    recorder.start()
    setRecording(true)
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
      setRecording(false)
    }
  }

  async function handleUpload() {
    if (!recordedBlob) return
    setUploading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append("file", recordedBlob, `reaction-${Date.now()}.webm`)

      const res = await fetch("/api/upload", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      onRecordingComplete(data.fileName)
      stopCamera()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al subir")
    } finally {
      setUploading(false)
    }
  }

  function retake() {
    setRecordedBlob(null)
    chunksRef.current = []
  }

  const recordedUrl = useMemo(
    () => (recordedBlob ? URL.createObjectURL(recordedBlob) : null),
    [recordedBlob],
  )

  // Asigna el stream al <video> una vez montado (el elemento solo existe con cameraActive).
  useEffect(() => {
    if (videoRef.current && stream && !recordedBlob) {
      videoRef.current.srcObject = stream
    }
  }, [stream, recordedBlob, cameraActive])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop())
    }
  }, [stream])

  // Revoca la URL del blob al desmontar o cambiar
  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl)
    }
  }, [recordedUrl])

  if (!cameraActive) {
    return (
      <div className="space-y-2">
        <Button variant="outline" size="sm" onClick={startCamera} className="gap-2">
          <Camera className="h-4 w-4" />
          Grabar reacción
        </Button>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-lg bg-black">
        {recordedUrl ? (
          <video
            src={recordedUrl}
            controls
            className="w-full max-h-48 object-contain"
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full max-h-48 object-contain"
          />
        )}
        {recording && (
          <div className="absolute top-2 right-2 flex items-center gap-1.5 rounded-full bg-red-500/80 px-2.5 py-1 text-xs text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            Grabando
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!recordedBlob ? (
          <>
            {!recording ? (
              <Button size="sm" onClick={startRecording} className="gap-2 bg-red-500 hover:bg-red-600">
                <Video className="h-4 w-4" />
                Iniciar grabación
              </Button>
            ) : (
              <Button size="sm" onClick={stopRecording} className="gap-2 bg-red-600 hover:bg-red-700">
                <StopCircle className="h-4 w-4" />
                Detener
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={stopCamera}>
              Cancelar
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" onClick={handleUpload} disabled={uploading} className="gap-2">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <VideoOff className="h-4 w-4" />
              )}
              {uploading ? "Subiendo..." : "Usar grabación"}
            </Button>
            <Button size="sm" variant="outline" onClick={retake}>
              Regrabar
            </Button>
          </>
        )}
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
