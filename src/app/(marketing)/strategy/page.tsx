"use client"

import { StrategyWizard } from "@/components/strategy/strategy-wizard"
import { useClient } from "@/lib/client-store"
import { Target } from "lucide-react"

export default function StrategyPage() {
  const { currentClient } = useClient()

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-500/20">
            <Target className="h-5 w-5 text-purple-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Clonación de Estrategias</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {currentClient
                ? `Analiza competidores y genera un blueprint adaptado a ${currentClient.name}`
                : "Selecciona un cliente para empezar"}
            </p>
          </div>
        </div>
      </div>
      <StrategyWizard />
    </div>
  )
}
