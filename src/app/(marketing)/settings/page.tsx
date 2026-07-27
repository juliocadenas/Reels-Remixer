"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Loader2, Link2, Link2Off, Check, AlertCircle, Camera, Video, Music2, Globe } from "lucide-react"
import { useSession } from "@/lib/auth-client"

interface PlatformInfo {
  platform: string
  name: string
  connected: boolean
  authUrl: string
}

const platformIcons: Record<string, React.ElementType> = {
  instagram: Camera,
  tiktok: Music2,
  youtube: Video,
  linkedin: Globe,
}

const platformColors: Record<string, string> = {
  instagram: "from-pink-500 to-purple-600",
  tiktok: "from-teal-400 to-cyan-500",
  youtube: "from-red-500 to-rose-600",
  linkedin: "from-blue-500 to-blue-700",
}

export default function SettingsPage() {
  const { data: session } = useSession()
  const [platforms, setPlatforms] = useState<PlatformInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function fetchPlatforms() {
    setLoading(true)
    try {
      const res = await fetch("/api/auth/platform")
      const data = await res.json()
      setPlatforms(data.platforms || [])
    } catch {
      setError("Error al cargar plataformas")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!session) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchPlatforms()
  }, [session])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("success") === "connected") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSuccess(`Cuenta de ${params.get("platform")} conectada exitosamente`)
      fetchPlatforms()
      window.history.replaceState({}, "", "/settings")
    } else if (params.get("error") === "auth_denied") {
      setError("Autorización cancelada por el usuario")
      window.history.replaceState({}, "", "/settings")
    } else if (params.get("error") === "invalid_state") {
      setError("Error de seguridad: estado inválido. Intenta de nuevo.")
      window.history.replaceState({}, "", "/settings")
    } else if (params.get("error") === "token_exchange") {
      setError(`Error al obtener token de ${params.get("platform")}. Verifica las credenciales en .env`)
      window.history.replaceState({}, "", "/settings")
    }
  }, [])

  async function handleDisconnect(platform: string) {
    await fetch("/api/auth/platform", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform }),
    })
    fetchPlatforms()
    setSuccess(`Cuenta de ${platform} desconectada`)
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-slate-500/20 to-gray-500/20">
          <Link2 className="h-5 w-5 text-slate-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Conexiones</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Conecta tus cuentas de redes sociales para publicar directamente
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
          <Button variant="ghost" size="xs" className="ml-auto h-6" onClick={() => setError(null)}>X</Button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-600">
          <Check className="h-4 w-4 shrink-0" />
          {success}
          <Button variant="ghost" size="xs" className="ml-auto h-6" onClick={() => setSuccess(null)}>X</Button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {platforms.map((p) => {
            const Icon = platformIcons[p.platform] || Link2
            return (
              <Card key={p.platform} className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br ${platformColors[p.platform] || "from-gray-500 to-gray-600"}`}>
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-sm">{p.name}</CardTitle>
                        <CardDescription className="text-xs">
                          {p.connected ? "Conectada" : "No conectada"}
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant={p.connected ? "default" : "outline"} className="text-xs">
                      {p.connected ? <Check className="mr-1 h-3 w-3" /> : null}
                      {p.connected ? "Activa" : "Inactiva"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {p.connected
                      ? `Publica videos directamente a ${p.name} desde el Remix Studio.`
                      : `Conecta tu cuenta de ${p.name} para publicar videos automáticamente.`
                    }
                  </p>
                  <div className="flex gap-2">
                    {p.connected ? (
                      <Button variant="outline" size="sm" onClick={() => handleDisconnect(p.platform)} className="gap-2">
                        <Link2Off className="h-4 w-4" />
                        Desconectar
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className={`gap-2 bg-gradient-to-r ${platformColors[p.platform] || "from-gray-500 to-gray-600"} text-white`}
                        onClick={() => { window.location.href = p.authUrl }}
                      >
                        <Link2 className="h-4 w-4" />
                        Conectar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
