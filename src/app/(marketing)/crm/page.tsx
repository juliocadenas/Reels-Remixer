"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useClient } from "@/lib/client-store"
import { Users, UserPlus, UserCheck, UserX, Mail, MessageCircle, Loader2 } from "lucide-react"

const STATUSES = ["new", "contacted", "qualified", "converted", "lost"] as const
const STATUS_LABELS: Record<string, string> = { new: "Nuevo", contacted: "Contactado", qualified: "Calificado", converted: "Convertido", lost: "Perdido" }
const STATUS_COLORS: Record<string, string> = { new: "bg-blue-500/10 text-blue-500 border-blue-500/20", contacted: "bg-amber-500/10 text-amber-500 border-amber-500/20", qualified: "bg-purple-500/10 text-purple-500 border-purple-500/20", converted: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", lost: "bg-red-500/10 text-red-500 border-red-500/20" }

interface Lead {
  id: string
  source: string
  handle: string | null
  message: string | null
  status: string
  metadata: string | null
  createdAt: string
}

export default function CrmPage() {
  const { currentClient } = useClient()
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(false)
  const [newHandle, setNewHandle] = useState("")
  const [newMessage, setNewMessage] = useState("")

  async function loadLeads() {
    if (!currentClient) return
    setLoading(true)
    try {
      const res = await fetch(`/api/leads?clientId=${currentClient.id}`)
      const data = await res.json()
      setLeads(data.leads || [])
    } catch (err) { console.error(err) } finally { setLoading(false) }
  }

  useEffect(() => { loadLeads() }, [currentClient]) // eslint-disable-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps

  async function createLead() {
    if (!currentClient || !newHandle.trim()) return
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: currentClient.id, source: "manual", handle: newHandle, message: newMessage }),
    })
    if (res.ok) { setNewHandle(""); setNewMessage(""); loadLeads() }
  }

  async function updateStatus(id: string, status: string) {
    await fetch("/api/leads", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) })
    loadLeads()
  }

  if (!currentClient) {
    return <div className="p-6"><Card className="border-amber-500/20 bg-amber-500/5"><CardContent className="p-6 text-sm text-amber-600">Selecciona un cliente para ver su CRM.</CardContent></Card></div>
  }

  const grouped = STATUSES.reduce((acc, s) => { acc[s] = leads.filter((l) => l.status === s); return acc }, {} as Record<string, Lead[]>)

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/20 to-blue-500/20">
          <Users className="h-5 w-5 text-indigo-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">CRM</h1>
          <p className="mt-1 text-sm text-muted-foreground">Pipeline de leads para {currentClient.name}</p>
        </div>
      </div>

      {/* Add lead */}
      <Card className="mb-6 border-border/50 bg-card/50">
        <CardContent className="flex items-end gap-3 p-4">
          <div className="flex-1">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Handle / Email</p>
            <input className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="@usuario o email..." value={newHandle} onChange={(e) => setNewHandle(e.target.value)} />
          </div>
          <div className="flex-[2]">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Mensaje</p>
            <input className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Nota opcional..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
          </div>
          <Button size="sm" onClick={createLead} disabled={!newHandle.trim()} className="gap-1"><UserPlus className="h-4 w-4" /> Añadir</Button>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {STATUSES.map((status) => (
            <div key={status}>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-medium text-muted-foreground">{STATUS_LABELS[status]}</span>
                <Badge variant="outline" className="text-[10px]">{grouped[status].length}</Badge>
              </div>
              <div className="space-y-2">
                {grouped[status].length === 0 && (
                  <div className="rounded-lg border border-dashed border-border/50 p-4 text-center text-xs text-muted-foreground/50">
                    Sin leads
                  </div>
                )}
                {grouped[status].map((lead) => (
                  <Card key={lead.id} className="border-border/50 bg-card/50">
                    <CardContent className="p-3">
                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {lead.source === "email" ? <Mail className="h-3 w-3" /> : <MessageCircle className="h-3 w-3" />}
                          {lead.handle || lead.source}
                        </div>
                        <Badge className={`px-1.5 py-0 text-[10px] border ${STATUS_COLORS[lead.status]}`}>
                          {STATUS_LABELS[lead.status]}
                        </Badge>
                      </div>
                      {lead.message && (
                        <p className="mb-2 text-xs text-muted-foreground line-clamp-2">{lead.message}</p>
                      )}
                      <p className="mb-2 text-[10px] text-muted-foreground/60">{new Date(lead.createdAt).toLocaleDateString("es-ES")}</p>
                      <div className="flex gap-1">
                        {status === "new" && <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => updateStatus(lead.id, "contacted")}><UserCheck className="h-3 w-3 mr-1" />Contactar</Button>}
                        {status === "contacted" && <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => updateStatus(lead.id, "qualified")}><UserCheck className="h-3 w-3 mr-1" />Calificar</Button>}
                        {status === "qualified" && <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => updateStatus(lead.id, "converted")}><UserPlus className="h-3 w-3 mr-1" />Convertir</Button>}
                        {(status === "new" || status === "contacted" || status === "qualified") && (
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-red-400 hover:text-red-500" onClick={() => updateStatus(lead.id, "lost")}><UserX className="h-3 w-3 mr-1" />Perder</Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
