"use client"

import { createContext, useContext, useState, useCallback, type ReactNode } from "react"

export interface ClientInfo {
  id: string
  name: string
  slug: string
  niche: string | null
}

interface ClientContextValue {
  currentClient: ClientInfo | null
  setCurrentClient: (client: ClientInfo) => void
  clearClient: () => void
}

const ClientContext = createContext<ClientContextValue>({
  currentClient: null,
  setCurrentClient: () => {},
  clearClient: () => {},
})

export function ClientProvider({ children, initialClient }: { children: ReactNode; initialClient?: ClientInfo | null }) {
  const [currentClient, setCurrentClientState] = useState<ClientInfo | null>(initialClient ?? null)

  const setCurrentClient = useCallback((client: ClientInfo) => {
    setCurrentClientState(client)
    if (typeof window !== "undefined") {
      localStorage.setItem("agenzy-client", client.id)
    }
  }, [])

  const clearClient = useCallback(() => {
    setCurrentClientState(null)
    if (typeof window !== "undefined") {
      localStorage.removeItem("agenzy-client")
    }
  }, [])

  return (
    <ClientContext.Provider value={{ currentClient, setCurrentClient, clearClient }}>
      {children}
    </ClientContext.Provider>
  )
}

export function useClient() {
  return useContext(ClientContext)
}
