"use client"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Loader2, Upload } from "lucide-react"
import type { ComponentType } from "react"

interface AssetUploadBtnProps {
  label: string
  icon?: ComponentType<{ className?: string }>
  accept: string
  uploading: boolean | string | null
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function AssetUploadBtn({ label, icon: Icon, accept, uploading, onUpload }: AssetUploadBtnProps) {
  return (
    <Button variant="outline" size="sm" className="relative gap-2" disabled={!!uploading}>
      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
      {label}
      <input type="file" accept={accept} className="absolute inset-0 cursor-pointer opacity-0" onChange={onUpload} />
    </Button>
  )
}

interface AssetUploadProps {
  label: string
  icon?: ComponentType<{ className?: string }>
  accept: string
  uploading: boolean | string | null
  file: string | null
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function AssetUpload({ label, accept, icon, uploading, file, onUpload }: AssetUploadProps) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="mt-1.5 flex items-center gap-2">
        <AssetUploadBtn label={file ? "Cambiar" : "Subir"} icon={icon} accept={accept} uploading={uploading} onUpload={onUpload} />
        {file && <Badge variant="secondary" className="text-xs">Listo</Badge>}
      </div>
    </div>
  )
}
