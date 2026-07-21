import { createAuthClient } from "better-auth/react"

const baseUrl = process.env.NEXT_PUBLIC_BETTER_AUTH_URL

if (!baseUrl && typeof window !== "undefined") {
  console.warn(
    "[Agenzy] NEXT_PUBLIC_BETTER_AUTH_URL no está configurada. " +
    "La autenticación puede no funcionar correctamente."
  )
}

export const authClient = createAuthClient({
  baseURL: baseUrl ?? "",
})

export const {
  signIn,
  signUp,
  signOut,
  useSession,
} = authClient
