"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useClient } from "@/lib/client-store"
import { ABTestPanel } from "@/components/ab-test-panel"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Film,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react"

interface Slot {
  id: string
  scheduledAt: string
  platform: string
  contentType: string
  script: string | null
  copy: string | null
  visualPrompt: string | null
  status: string
  approvalStatus: string
  remix?: { id: string; status: string } | null
}

const formatColors: Record<string, string> = {
  reel: "from-pink-500/20 to-rose-500/20 border-pink-500/30",
  carrusel: "from-blue-500/20 to-cyan-500/20 border-blue-500/30",
  story: "from-amber-500/20 to-orange-500/20 border-amber-500/30",
  post: "from-emerald-500/20 to-teal-500/20 border-emerald-500/30",
}

const statusColors: Record<string, string> = {
  planned: "bg-blue-500/10 text-blue-600",
  produced: "bg-amber-500/10 text-amber-600",
  scheduled: "bg-purple-500/10 text-purple-600",
  published: "bg-emerald-500/10 text-emerald-600",
}

export function WeeklyCalendar() {
  const { currentClient } = useClient()
  const [slots, setSlots] = useState<Slot[]>([])

  const [generating, setGenerating] = useState(false)
  const [weekStart, setWeekStart] = useState<Date>(() => {
    const d = new Date()
    const day = d.getDay()
    const diff = day === 0 ? -6 : 1 - day
    d.setDate(d.getDate() + diff)
    d.setHours(0, 0, 0, 0)
    return d
  })
  const [error, setError] = useState<string | null>(null)

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(weekStart.getDate() + i)
    return d
  })

  const dayNames = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"]

  async function loadSlots() {
    if (!currentClient) return
    try {
      const res = await fetch(`/api/planner?clientId=${currentClient.id}`)
      const data = await res.json()
      setSlots(data.slots ?? [])
    } catch (err) {
      console.error(err)
    }
  }

  useState(() => { loadSlots() })

  async function handleGenerate() {
    if (!currentClient) return
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch("/api/planner/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: currentClient.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSlots(data.slots ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error generating plan")
    } finally {
      setGenerating(false)
    }
  }

  async function updateSlotStatus(slotId: string, status: string) {
    try {
      const res = await fetch("/api/planner", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId, status }),
      })
      if (res.ok) loadSlots()
    } catch (err) {
      console.error(err)
    }
  }

  function getSlotsForDay(date: Date): Slot[] {
    const dateStr = date.toDateString()
    return slots.filter((s) => new Date(s.scheduledAt).toDateString() === dateStr)
  }

  const today = new Date().toDateString()

  return (
    <div className="space-y-4">
      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              const d = new Date(weekStart)
              d.setDate(d.getDate() - 7)
              setWeekStart(d)
            }}
          >
            <ArrowLeft className="h-3 w-3" />
          </Button>
          <span className="text-sm font-medium">
            {days[0].toLocaleDateString("es-ES", { day: "numeric", month: "long" })} — {days[6].toLocaleDateString("es-ES", { day: "numeric", month: "long" })}
          </span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              const d = new Date(weekStart)
              d.setDate(d.getDate() + 7)
              setWeekStart(d)
            }}
          >
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
        <Button
          size="sm"
          onClick={handleGenerate}
          disabled={generating || !currentClient}
          className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {generating ? "Generando..." : "Generar semana"}
        </Button>
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-2">
        {days.map((day, i) => {
          const daySlots = getSlotsForDay(day)
          const isToday = day.toDateString() === today
          return (
            <div key={i} className="min-h-[200px]">
              <div className={`mb-1 rounded-lg px-2 py-1 text-center text-xs font-bold ${
                isToday ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white" : "bg-muted text-muted-foreground"
              }`}>
                {dayNames[i]}
                <br />
                {day.getDate()}
              </div>
              <div className="space-y-1">
                {daySlots.length === 0 && (
                  <div className="flex h-16 items-center justify-center rounded-lg border border-dashed border-border/50">
                    <Plus className="h-3 w-3 text-muted-foreground/50" />
                  </div>
                )}
                {daySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className={`rounded-lg border bg-gradient-to-br p-2 text-xs ${formatColors[slot.contentType] || "from-gray-500/20 to-gray-500/20 border-gray-500/30"}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <Badge variant="outline" className="px-1 py-0 text-[10px] capitalize">
                        {slot.contentType}
                      </Badge>
                      <Badge className={`px-1 py-0 text-[10px] ${statusColors[slot.status] || ""}`}>
                        {slot.status}
                      </Badge>
                    </div>
                    {slot.copy && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                        {slot.copy}
                      </p>
                    )}
                    {slot.script && !slot.copy && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                        {slot.script}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {slot.status === "planned" && (
                        <button
                          onClick={() => updateSlotStatus(slot.id, "produced")}
                          className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-600 hover:bg-emerald-500/20"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      )}
                      {slot.remix && (
                        <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[10px] text-purple-600">
                          <Film className="h-3 w-3" />
                        </span>
                      )}
                      <ABTestPanel
                        slotId={slot.id}
                        topic={slot.copy || slot.script || slot.contentType}
                        platform={slot.platform}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Summary */}
      {slots.length > 0 && (
        <Card className="border-border/50 bg-card/50">
          <CardContent className="flex items-center justify-between p-3 text-xs text-muted-foreground">
            <span>{slots.filter((s) => s.status === "planned").length} planeados</span>
            <span>{slots.filter((s) => s.status === "produced").length} producidos</span>
            <span>{slots.filter((s) => s.status === "published").length} publicados</span>
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {!currentClient && (
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-4 text-sm text-amber-600">
            Selecciona un cliente para planificar su contenido semanal.
          </CardContent>
        </Card>
      )}
    </div>
  )
}
