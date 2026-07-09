import type { Metadata } from "next"
import "./globals.css"
import { Providers } from "@/lib/providers"

export const metadata: Metadata = {
  title: "Reels Remixer — Remixea. Publica. Crece.",
  description:
    "Descarga, remixea y publica videos de Instagram, TikTok y YouTube Shorts. La herramienta definitiva para marketing de afiliados.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className="h-full">
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
