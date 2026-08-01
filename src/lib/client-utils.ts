import { prisma } from "./db"

/** Convierte un nombre legible en slug seguro (ASCII, kebab-case). */
export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base || "client"
}

/**
 * Genera un slug único para un cliente dentro del owner.
 * Excluye un clientId cuando se trata de update del mismo registro.
 */
export async function generateClientSlug(
  name: string,
  ownerId: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(name)
  let slug = base
  let n = 2

  while (
    await prisma.client.findFirst({
      where: {
        slug,
        ownerId,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    })
  ) {
    slug = `${base}-${n++}`
  }

  return slug
}
