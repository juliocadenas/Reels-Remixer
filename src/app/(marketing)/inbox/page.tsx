"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useClient } from "@/lib/client-store"
import { MessageSquare, Send, Inbox, Camera, Music2, Globe, CheckCheck, Clock, AlertCircle } from "lucide-react"

const MOCK_MESSAGES = [
  { id: "1", platform: "instagram", from: "@marcos_dev", text: "Hola! Me encantó el último reel. ¿Trabajan con startups?", read: false, time: "hace 5 min" },
  { id: "2", platform: "instagram", from: "@laura_creative", text: "¿Cuánto cuesta el plan mensual?", read: false, time: "hace 12 min" },
  { id: "3", platform: "tiktok", from: "@carlos_tok", text: "Excelente contenido! Me gustaría colaborar", read: true, time: "hace 1 hora" },
  { id: "4", platform: "tiktok", from: "@ana_viral", text: "¿Usan IA para los guiones? Increíble", read: true, time: "hace 2 horas" },
  { id: "5", platform: "instagram", from: "@pablo_marketing", text: "Quiero agendar una llamada para mi agencia", read: true, time: "hace 3 horas" },
]

const PLATFORM_ICONS: Record<string, React.ElementType> = { instagram: Camera, tiktok: Music2 }

export default function InboxPage() {
  const { currentClient } = useClient()
  const [messages] = useState(MOCK_MESSAGES)
  const [selected, setSelected] = useState<string | null>(null)
  const [reply, setReply] = useState("")

  const selectedMsg = messages.find((m) => m.id === selected)

  if (!currentClient) {
    return <div className="p-6"><Card className="border-amber-500/20 bg-amber-500/5"><CardContent className="p-6 text-sm text-amber-600">Selecciona un cliente para ver su inbox.</CardContent></Card></div>
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500/20 to-emerald-500/20">
          <Inbox className="h-5 w-5 text-teal-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inbox</h1>
          <p className="mt-1 text-sm text-muted-foreground">Bandeja unificada para {currentClient.name}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Message list */}
        <Card className="border-border/50 bg-card/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-medium">
              <span>Mensajes recientes</span>
              <Badge variant="secondary" className="text-[10px]">{messages.filter((m) => !m.read).length} sin leer</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {messages.map((msg) => {
              const Icon = PLATFORM_ICONS[msg.platform] || Globe
              return (
                <div
                  key={msg.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg p-3 transition-colors hover:bg-accent/50 ${selected === msg.id ? "bg-accent" : ""} ${!msg.read ? "border-l-2 border-teal-500" : ""}`}
                  onClick={() => setSelected(msg.id)}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className={`truncate text-xs ${!msg.read ? "font-semibold" : ""}`}>{msg.from}</p>
                      {!msg.read ? <span className="h-2 w-2 shrink-0 rounded-full bg-teal-500" /> : null}
                    </div>
                    <p className="truncate text-[11px] text-muted-foreground">{msg.text}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground/60">{msg.time}</p>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* Message detail */}
        <Card className="border-border/50 bg-card/50">
          {selectedMsg ? (
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <Badge variant="outline" className="capitalize text-[10px]">{selectedMsg.platform}</Badge>
                <span className="text-sm font-medium">{selectedMsg.from}</span>
                <span className="text-[10px] text-muted-foreground/60">{selectedMsg.time}</span>
                {selectedMsg.read ? <CheckCheck className="h-3 w-3 text-muted-foreground/40" /> : <Clock className="h-3 w-3 text-amber-400" />}
              </div>

              <div className="mb-4 rounded-lg bg-background p-3">
                <p className="text-sm">{selectedMsg.text}</p>
              </div>

              <div className="flex gap-2 mb-3">
                <textarea
                  className="min-h-[80px] flex-1 resize-none rounded-lg border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Escribe tu respuesta..."
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" disabled={!reply.trim()} className="gap-1.5"><Send className="h-3 w-3" /> Enviar respuesta</Button>
                <Button variant="outline" size="sm" className="gap-1.5"><AlertCircle className="h-3 w-3" /> Marcar como lead</Button>
              </div>
            </CardContent>
          ) : (
            <CardContent className="flex items-center justify-center p-10">
              <div className="text-center">
                <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">Selecciona un mensaje para responder</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  )
}
