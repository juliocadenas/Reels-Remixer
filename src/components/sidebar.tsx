"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ClientSwitcher } from "@/components/client-switcher"
import {
  BarChart3,
  CalendarDays,
  CopyCheck,
  Film,
  Globe,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wand2,
} from "lucide-react"

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/strategy", label: "Estrategia", icon: Target },
  { href: "/planner", label: "Planificador", icon: CalendarDays },
  { href: "/studio", label: "Remix Studio", icon: Film },
  { href: "/repurpose", label: "Repurposing", icon: CopyCheck },
  { href: "/analytics", label: "Analítica", icon: BarChart3 },
  { href: "/trends", label: "Tendencias", icon: TrendingUp },
  { href: "/designer", label: "Diseñador", icon: Wand2 },
  { href: "/crm", label: "CRM", icon: Users },
  { href: "/inbox", label: "Inbox", icon: MessageSquare },
  { href: "/settings", label: "Conexiones", icon: Link2 },
  { href: "/history", label: "Historial", icon: Globe },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-border/40 bg-sidebar">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b border-border/40 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight">
          Agenzy
        </span>
      </div>

      {/* Client Switcher */}
      <div className="border-b border-border/40 px-3 py-3">
        <ClientSwitcher />
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/10 hover:text-sidebar-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-border/40 p-4">
        <Link href="/">
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-xs text-muted-foreground">
            <Globe className="h-3.5 w-3.5" />
            Volver al inicio
          </Button>
        </Link>
      </div>
    </aside>
  )
}
