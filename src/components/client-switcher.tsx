"use client"

import { useEffect, useState } from "react"
import { useClient, type ClientInfo } from "@/lib/client-store"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Building2, Check, ChevronsUpDown } from "lucide-react"

export function ClientSwitcher() {
  const { currentClient, setCurrentClient } = useClient()
  const [clients, setClients] = useState<ClientInfo[]>([])

  useEffect(() => {
    fetch("/api/clients")
      .then((res) => res.json())
      .then((data) => {
        const list = data.clients ?? []
        setClients(list)

        // Restore last selected client from localStorage
        if (!currentClient && list.length > 0) {
          const savedId = localStorage.getItem("agenzy-client")
          const saved = savedId ? list.find((c: ClientInfo) => c.id === savedId) : null
          setCurrentClient(saved ?? list[0])
        }
      })
      .catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (clients.length === 0) return null

  const selected = currentClient ?? clients[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button className="flex w-full items-center gap-2 rounded-lg border border-border/40 bg-background/50 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50">
            <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 truncate font-medium">{selected.name}</span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>
        }
      />
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-foreground">Cliente activo</span>
            <span className="text-xs text-muted-foreground">{clients.length} clientes</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {clients.map((client) => (
          <DropdownMenuItem
            key={client.id}
            onClick={() => setCurrentClient(client)}
            className="flex items-center gap-2"
          >
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1">{client.name}</span>
            {currentClient?.id === client.id && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
