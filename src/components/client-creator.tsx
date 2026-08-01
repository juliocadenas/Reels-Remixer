"use client"

import { useState, type ReactElement } from "react"
import { Plus, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useClient, type ClientInfo } from "@/lib/client-store"
import type { VariantProps } from "class-variance-authority"
import type { Button as ButtonType } from "@/components/ui/button"

type ButtonVariant = VariantProps<typeof ButtonType>["variant"]
type ButtonSize = VariantProps<typeof ButtonType>["size"]

interface ClientCreatorProps {
  triggerVariant?: ButtonVariant
  triggerSize?: ButtonSize
  triggerClassName?: string
  triggerLabel?: string
  triggerIcon?: boolean
  /** Elemento personalizado como trigger (dentro de menús/dropdowns). */
  trigger?: ReactElement
  onCreated?: (client: ClientInfo) => void
}

export function ClientCreator({
  triggerVariant = "outline",
  triggerSize = "sm",
  triggerClassName = "w-full",
  triggerLabel = "Nuevo cliente",
  triggerIcon = true,
  trigger,
  onCreated,
}: ClientCreatorProps) {
  const router = useRouter()
  const { setCurrentClient } = useClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [niche, setNiche] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError("El nombre es obligatorio")
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), niche: niche.trim() || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Error al crear cliente")

      const client: ClientInfo = {
        id: data.client.id,
        name: data.client.name,
        slug: data.client.slug,
        niche: data.client.niche,
      }
      setCurrentClient(client)
      onCreated?.(client)
      router.refresh()

      setName("")
      setNiche("")
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? (
        <DialogTrigger render={trigger} />
      ) : (
        <DialogTrigger
          render={
            <Button variant={triggerVariant} size={triggerSize} className={triggerClassName} />
          }
        >
          {triggerIcon && <Plus className="h-4 w-4" />}
          {triggerLabel}
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo cliente</DialogTitle>
          <DialogDescription>
            Crea un cliente para empezar a planificar contenido, remixes y publicaciones.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="client-name">Nombre</Label>
            <Input
              id="client-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Restaurante La Tasca"
              autoFocus
              disabled={loading}
              maxLength={100}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="client-niche">Nicho (opcional)</Label>
            <Input
              id="client-niche"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="Ej: Gastronomía, Fitness, Tech..."
              disabled={loading}
              maxLength={100}
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Crear
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
