import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const rawUrl = process.env.DATABASE_URL ?? '';
const cleanUrl = rawUrl
  .replace(/^psql\s+['"]?|['"]$/g, '')
  .replace(/^["']|["']$/g, '')
  .trim();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: cleanUrl ? { db: { url: cleanUrl } } : undefined,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

const LOCAL_FALLBACK_EMAIL = 'local@inboxtrack.app';

export async function getOrCreateActiveUser() {
  const allowedEmail = process.env.ALLOWED_EMAIL?.trim().toLowerCase();

  const existing =
    (allowedEmail
      ? await prisma.user.findFirst({
          where: { email: { equals: allowedEmail, mode: 'insensitive' } },
          include: { parserConfig: true },
        })
      : null) ??
    (await prisma.user.findFirst({
      where: { accessToken: { not: null } },
      orderBy: { updatedAt: 'desc' },
      include: { parserConfig: true },
    })) ??
    (await prisma.user.findFirst({
      orderBy: { updatedAt: 'desc' },
      include: { parserConfig: true },
    }));

  if (existing) {
    if (!existing.parserConfig) {
      await prisma.parserConfig.create({
        data: { userId: existing.id },
      });
      return prisma.user.findUniqueOrThrow({
        where: { id: existing.id },
        include: { parserConfig: true },
      });
    }
    return existing;
  }

  return prisma.user.create({
    data: {
      email: LOCAL_FALLBACK_EMAIL,
      parserConfig: {
        create: {},
      },
    },
    include: { parserConfig: true },
  });
}
