import { PrismaClient } from "../src/generated/prisma/client"
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db"
const adapter = new PrismaBetterSqlite3({ url: databaseUrl.replace("file:", "") })
const prisma = new PrismaClient({ adapter })

async function main() {
  // Check if we already have data
  const existingUsers = await prisma.user.count()
  if (existingUsers > 0) {
    console.log("La DB ya tiene datos. Saltando seed.")
    return
  }

  // Create agency owner (default user)
  const user = await prisma.user.create({
    data: {
      id: "demo-owner",
      name: "Dueño Agenzy",
      email: "demo@agenzy.ai",
      emailVerified: true,
    },
  })
  console.log("Usuario creado:", user.email)

  // Demo clients
  const clients = [
    {
      id: "client-restaurant",
      ownerId: user.id,
      name: "La Cocina de Juan",
      slug: "la-cocina-de-juan",
      niche: "restaurantes",
      brandKit: JSON.stringify({
        primary: "#E63946",
        secondary: "#1D3557",
        fonts: { heading: "Poppins", body: "Inter" },
        tone: "cálido y cercano",
        hashtags: ["#cocina", "#recetas", "#foodie"],
      }),
      aiConfig: JSON.stringify({
        provider: "local",
        model: "llama-3.1-70b",
        fallbackProvider: "openrouter",
      }),
    },
    {
      id: "client-ecommerce",
      ownerId: user.id,
      name: "Moda Express",
      slug: "moda-express",
      niche: "e-commerce",
      brandKit: JSON.stringify({
        primary: "#457B9D",
        secondary: "#F1FAEE",
        fonts: { heading: "Playfair Display", body: "Inter" },
        tone: "aspiracional y moderno",
        hashtags: ["#moda", "#estilo", "#ecommerce"],
      }),
      aiConfig: JSON.stringify({
        provider: "local",
        model: "qwen-2.5-72b",
      }),
    },
    {
      id: "client-coach",
      ownerId: user.id,
      name: "Emprende Hoy",
      slug: "emprende-hoy",
      niche: "coaching",
      brandKit: JSON.stringify({
        primary: "#2A9D8F",
        secondary: "#264653",
        fonts: { heading: "Inter", body: "Inter" },
        tone: "motivacional y directo",
        hashtags: ["#emprendimiento", "#coaching", "#crecimiento"],
      }),
      aiConfig: JSON.stringify({
        provider: "openrouter",
        model: "anthropic/claude-3.5-sonnet",
      }),
    },
  ]

  for (const client of clients) {
    await prisma.client.create({ data: client })
    console.log("Cliente creado:", client.name)
  }

  // Create social accounts for each client
  const accounts = [
    { clientId: "client-restaurant", platform: "instagram", handle: "@lacocinadejuan" },
    { clientId: "client-restaurant", platform: "tiktok", handle: "@lacocinadejuan" },
    { clientId: "client-ecommerce", platform: "instagram", handle: "@modaexpress" },
    { clientId: "client-ecommerce", platform: "youtube", handle: "@modaexpress" },
    { clientId: "client-coach", platform: "instagram", handle: "@emprendehoy" },
    { clientId: "client-coach", platform: "linkedin", handle: "@emprendehoy" },
    { clientId: "client-coach", platform: "tiktok", handle: "@emprendehoy" },
  ]

  for (const acc of accounts) {
    await prisma.socialAccount.create({
      data: {
        clientId: acc.clientId,
        platform: acc.platform,
        handle: acc.handle,
      },
    })
  }
  console.log(`${accounts.length} cuentas sociales creadas`)

  console.log("\n✅ Seed completado. Inicia sesión con: demo@agenzy.ai")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
