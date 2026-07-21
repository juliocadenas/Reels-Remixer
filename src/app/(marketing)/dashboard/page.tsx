"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

import { useClient } from "@/lib/client-store"
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Film,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Copy,
  Hash,
  Palette,
  MessageSquare,
} from "lucide-react"
import Link from "next/link"

interface DashboardMetrics {
  plannedContent: number
  publishedContent: number
  totalLeads: number
  newLeads: number
  clients: number
}

export default function DashboardPage() {
  const { currentClient } = useClient()
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)

  useEffect(() => {
    if (!currentClient) return
    fetch(`/api/leads?clientId=${currentClient.id}`)
      .then((r) => r.json())
      .then((data) => {
        const leads = data.leads || []
        setMetrics({
          plannedContent: 0,
          publishedContent: 0,
          totalLeads: leads.length,
          newLeads: leads.filter((l: { status: string }) => l.status === "new").length,
          clients: 1,
        })
      })
      .catch(() => {})
  }, [currentClient])

  const metricCards = [
    { label: "Planeado", value: metrics?.plannedContent ?? "—", icon: CalendarDays },
    { label: "Publicados", value: metrics?.publishedContent ?? "—", icon: TrendingUp },
    { label: "Leads totales", value: metrics?.totalLeads ?? "—", icon: Users },
    { label: "Leads nuevos", value: metrics?.newLeads ?? "—", icon: Sparkles },
  ]

  const modules = [
    { href: "/strategy", icon: Target, title: "Estrategia", desc: "Clona y adapta estrategias", color: "from-violet-500 to-purple-600" },
    { href: "/planner", icon: CalendarDays, title: "Planificador", desc: "Contenido semanal en 1 clic", color: "from-blue-500 to-cyan-500" },
    { href: "/studio", icon: Film, title: "Remix Studio", desc: "Descarga y edita videos", color: "from-pink-500 to-rose-600" },
    { href: "/analytics", icon: BarChart3, title: "Analítica", desc: "KPIs y reportes", color: "from-emerald-500 to-teal-600" },
    { href: "/repurpose", icon: Copy, title: "Repurpose", desc: "Multiplica tu contenido", color: "from-amber-500 to-yellow-600" },
    { href: "/trends", icon: Hash, title: "Tendencias", desc: "Hashtags y trends", color: "from-purple-500 to-pink-600" },
    { href: "/designer", icon: Palette, title: "Diseñador", desc: "Gráficos con IA", color: "from-pink-500 to-rose-600" },
    { href: "/crm", icon: Users, title: "CRM", desc: "Pipeline de leads", color: "from-indigo-500 to-blue-600" },
    { href: "/inbox", icon: MessageSquare, title: "Inbox", desc: "Bandeja unificada", color: "from-teal-500 to-emerald-600" },
  ]

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">
          {currentClient ? currentClient.name : "Agenzy"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {currentClient?.niche
            ? `Nicho: ${currentClient.niche}`
            : "Selecciona un cliente para empezar"}
        </p>
      </div>

      {/* Metrics */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((m) => {
          const Icon = m.icon
          return (
            <Card key={m.label} className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{m.label}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{m.value}</div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Modules grid */}
      <div className="mb-8">
        <h2 className="mb-4 text-lg font-semibold">Módulos</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => {
            const Icon = mod.icon
            return (
              <Link key={mod.href} href={mod.href}>
                <Card className="group cursor-pointer border-border/50 bg-card/50 backdrop-blur-sm transition-all hover:shadow-lg hover:shadow-primary/5">
                  <CardHeader>
                    <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br ${mod.color} bg-opacity-20`}>
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                    <CardTitle className="text-sm">{mod.title}</CardTitle>
                    <CardDescription className="text-xs">{mod.desc}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-xs font-medium text-primary">
                      Ir <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
