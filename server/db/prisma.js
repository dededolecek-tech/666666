let prisma = null

export const getPrisma = async () => {
  if (!process.env.DATABASE_URL) return null
  if (prisma) return prisma
  try {
    const { PrismaClient } = await import('@prisma/client')
    prisma = new PrismaClient()
    return prisma
  } catch {
    return null
  }
}

export const getDatabaseMode = async () => {
  const client = await getPrisma()
  return client ? 'postgresql-prisma' : 'json-fallback'
}
