import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { fetchCandidateEmails, SYNC_FLOOR_MS } from '@/lib/gmail';
import { parseEmailWithGemini } from '@/lib/gemini-parser';

const activeUserSyncs = new Set<string>();

const STATUS_RANK: Record<string, number> = {
  GHOSTED: 0,
  APPLIED: 1,
  ASSESSMENT: 2,
  INTERVIEW: 3,
  OFFER: 4,
  REJECTED: 4,
};

function shouldAdvanceStatus(current: string, incoming: string): boolean {
  if (current === incoming) return false;
  const currentRank = STATUS_RANK[current] ?? 1;
  const incomingRank = STATUS_RANK[incoming] ?? 1;
  return incomingRank > currentRank;
}

function isPrismaUniqueConstraintError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === 'P2002';
  }
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

export async function POST() {
  let activeUserId: string | null = null;
  try {
    const user = await getSessionUser();
    if (!user || !user.accessToken) {
      return NextResponse.json(
        { error: 'Sign in with Google to modify data' },
        { status: 401 }
      );
    }

    if (activeUserSyncs.has(user.id)) {
      return NextResponse.json({
        skipped: true,
        message: 'Sync already in progress',
      });
    }
    activeUserSyncs.add(user.id);
    activeUserId = user.id;

    const config = user.parserConfig;

    const resumeKeywords = config
      ? (JSON.parse(config.resumeKeywords) as string[])
      : ['resume', 'cv', 'portfolio', 'application for'];
    const ignoredDomains = config
      ? (JSON.parse(config.ignoredDomains) as string[])
      : [];

    const { candidates, nextPageToken } = await fetchCandidateEmails({
      userId: user.id,
      userEmail: user.email,
      accessToken: user.accessToken,
      refreshToken: user.refreshToken,
      lookbackDays: config?.lookbackDays ?? 60,
      autoScanSentFolder: config?.autoScanSentFolder ?? true,
      resumeKeywords,
      ignoredDomains,
      initialBackfillDone: user.initialBackfillDone,
      backfillPageToken: user.backfillPageToken,
      lastSyncedAt: user.lastSyncedAt,
      maxCandidates: user.initialBackfillDone ? 50 : 25,
    });

    // Deduplicate incoming Gmail messages by gmailMessageId before parsing or database writes
    const uniqueCandidatesMap = new Map<string, (typeof candidates)[number]>();
    for (const candidate of candidates) {
      if (
        candidate.gmailMessageId &&
        !uniqueCandidatesMap.has(candidate.gmailMessageId)
      ) {
        uniqueCandidatesMap.set(candidate.gmailMessageId, candidate);
      }
    }
    const dedupedCandidates = Array.from(uniqueCandidatesMap.values());

    // Pre-fetch existing gmailMessageIds in one query to skip already-ingested events
    const candidateMessageIds = dedupedCandidates.map((c) => c.gmailMessageId);
    const existingEvents =
      candidateMessageIds.length > 0
        ? await prisma.emailEvent.findMany({
            where: { gmailMessageId: { in: candidateMessageIds } },
            select: { gmailMessageId: true },
          })
        : [];
    const seenEventIds = new Set(existingEvents.map((e) => e.gmailMessageId));

    let newApplications = 0;
    let updatedStatuses = 0;

    for (const candidate of dedupedCandidates) {
      if (seenEventIds.has(candidate.gmailMessageId)) continue;
      seenEventIds.add(candidate.gmailMessageId);

      let parsed;
      try {
        parsed = await parseEmailWithGemini(candidate);
      } catch (parseError) {
        console.error(
          `Failed to parse email ${candidate.gmailMessageId}:`,
          parseError
        );
        continue;
      }
      if (!parsed || !parsed.isJobRelated) continue;

      const eventPayload = {
        gmailMessageId: candidate.gmailMessageId,
        direction: candidate.direction,
        subject: candidate.subject,
        sender: candidate.sender,
        recipient: candidate.recipient,
        snippet: candidate.snippet,
        receivedAt: new Date(candidate.receivedAt),
        hasAttachment: candidate.hasAttachment,
        attachmentName: candidate.attachmentName ?? null,
      };

      try {
        let existingApp = await prisma.application.findUnique({
          where: { gmailThreadId: candidate.gmailThreadId },
        });
        if (existingApp && existingApp.userId !== user.id) {
          existingApp = null;
        }

        if (!existingApp && parsed.company && parsed.role) {
          existingApp = await prisma.application.findFirst({
            where: {
              userId: user.id,
              company: { equals: parsed.company.trim(), mode: 'insensitive' },
              role: { equals: parsed.role.trim(), mode: 'insensitive' },
            },
          });
        }

        if (existingApp) {
          const inserted = await prisma.emailEvent.createMany({
            data: [
              {
                applicationId: existingApp.id,
                ...eventPayload,
              },
            ],
            skipDuplicates: true,
          });

          if (
            inserted.count > 0 &&
            shouldAdvanceStatus(existingApp.status, parsed.status)
          ) {
            await prisma.application.update({
              where: { id: existingApp.id },
              data: {
                status: parsed.status,
                lastUpdatedAt: new Date(candidate.receivedAt),
              },
            });
            updatedStatuses += 1;
          }
        } else {
          // In normal incremental mode, never insert new applications older than Dec 8, 2026 00:00 IST
          const candidateTimeMs = new Date(candidate.receivedAt).getTime();
          if (user.initialBackfillDone && candidateTimeMs < SYNC_FLOOR_MS) {
            continue;
          }

          await prisma.application.create({
            data: {
              userId: user.id,
              company: parsed.company || 'Unknown Company',
              role: parsed.role || 'Software Role',
              platform: parsed.platform,
              status: parsed.status,
              appliedAt: new Date(candidate.receivedAt),
              lastUpdatedAt: new Date(candidate.receivedAt),
              location: parsed.location || null,
              compensation: parsed.compensation || null,
              contactName: parsed.contactName || null,
              contactEmail: parsed.contactEmail || null,
              gmailThreadId: candidate.gmailThreadId,
              gmailSubject: candidate.subject,
              notes: parsed.summary || '',
              isManual: false,
              timeline: {
                create: eventPayload,
              },
            },
          });
          newApplications += 1;
        }
      } catch (writeError) {
        if (isPrismaUniqueConstraintError(writeError)) {
          // Recover idempotently if a concurrent sync created the application or event first
          const racedApp = await prisma.application.findUnique({
            where: { gmailThreadId: candidate.gmailThreadId },
          });
          if (racedApp && racedApp.userId === user.id) {
            const inserted = await prisma.emailEvent.createMany({
              data: [
                {
                  applicationId: racedApp.id,
                  ...eventPayload,
                },
              ],
              skipDuplicates: true,
            });
            if (
              inserted.count > 0 &&
              shouldAdvanceStatus(racedApp.status, parsed.status)
            ) {
              await prisma.application.update({
                where: { id: racedApp.id },
                data: {
                  status: parsed.status,
                  lastUpdatedAt: new Date(candidate.receivedAt),
                },
              });
              updatedStatuses += 1;
            }
          }
          continue;
        }
        throw writeError;
      }
    }

    const syncedAt = new Date();
    const hasMore = !user.initialBackfillDone && Boolean(nextPageToken);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastSyncedAt: syncedAt,
        initialBackfillDone: !user.initialBackfillDone
          ? !nextPageToken
          : true,
        backfillPageToken: hasMore ? nextPageToken : null,
      },
    });

    const applications = await prisma.application.findMany({
      where: { userId: user.id },
      include: { timeline: { orderBy: { receivedAt: 'asc' } } },
      orderBy: [{ lastUpdatedAt: 'desc' }, { appliedAt: 'desc' }],
    });

    return NextResponse.json({
      result: {
        scannedMessages: dedupedCandidates.length,
        newApplications,
        updatedStatuses,
        syncedAt: syncedAt.toISOString(),
        hasMore,
      },
      applications,
    });
  } catch (error) {
    console.error('POST /api/sync error:', error);
    const isPrismaError =
      error instanceof Prisma.PrismaClientKnownRequestError ||
      error instanceof Prisma.PrismaClientUnknownRequestError ||
      error instanceof Prisma.PrismaClientValidationError ||
      error instanceof Prisma.PrismaClientInitializationError;
    const message = isPrismaError
      ? 'Failed to save synced emails. Please try again.'
      : error instanceof Error
        ? error.message
        : 'Failed to sync Gmail inbox';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (activeUserId) {
      activeUserSyncs.delete(activeUserId);
    }
  }
}
