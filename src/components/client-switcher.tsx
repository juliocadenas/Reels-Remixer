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
import { Building2, Check, ChevronsUpDown, Plus } from "lucide-react"
import { ClientCreator } from "@/components/client-creator"

export function ClientSwitcher() {
  const { currentClient, setCurrentClient } = useClient()
  const [clients, setClients] = useState<ClientInfo[]>([])

  const refresh = () => {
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
  }

  useEffect(() => {
    refresh()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const activeClients = clients.filter((c) => !("status" in c && c.status === "archived"))
  const selected = currentClient ?? activeClients[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button className="flex w-full items-center gap-2 rounded-lg border border-border/40 bg-background/50 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50">
            <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 truncate font-medium">
              {selected ? selected.name : "Sin cliente"}
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>
        }
      />
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-foreground">Cliente activo</span>
            <span className="text-xs text-muted-foreground">
              {activeClients.length} cliente{activeClients.length === 1 ? "" : "s"}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {activeClients.length === 0 ? (
          <div className="px-2 py-3 text-center text-xs text-muted-foreground">
            Sin clientes todavía
          </div>
        ) : (
          activeClients.map((client) => (
            <DropdownMenuItem
              key={client.id}
              onClick={() => setCurrentClient(client)}
              className="flex items-center gap-2"
            >
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1">{client.name}</span>
              {currentClient?.id === client.id && (
                <Check className="h-3.5 w-3.5 text-primary" />
              )}
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          closeOnClick={false}
          render={
            <ClientCreator
              trigger={
                <span className="flex w-full items-center gap-2 px-1.5 py-1 text-sm">
                  <Plus className="h-4 w-4 text-primary" />
                  <span className="flex-1 text-primary">Nuevo cliente</span>
                </span>
              }
              onCreated={(c) => {
                refresh()
                setCurrentClient(c)
              }}
            />
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
