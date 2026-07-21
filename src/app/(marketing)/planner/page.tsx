"use client"

import { WeeklyCalendar } from "@/components/planner/weekly-calendar"
import { useClient } from "@/lib/client-store"
import { CalendarDays } from "lucide-react"

export default function PlannerPage() {
  const { currentClient } = useClient()
  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
          <CalendarDays className="h-5 w-5 text-blue-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Planificador Semanal</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {currentClient
              ? `Contenido planeado para ${currentClient.name}`
              : "Selecciona un cliente para ver su planificación"}
          </p>
        </div>
      </div>
      <WeeklyCalendar />
    </div>
  )
}
