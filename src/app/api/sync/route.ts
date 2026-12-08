import { NextResponse } from 'next/server';
import { getOrCreateActiveUser, prisma } from '@/lib/prisma';
import { fetchCandidateEmails, SYNC_FLOOR_MS } from '@/lib/gmail';
import { parseEmailWithGemini } from '@/lib/gemini-parser';

let isSyncInProgress = false;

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

export async function POST() {
  if (isSyncInProgress) {
    return NextResponse.json({
      skipped: true,
      message: 'Sync already in progress',
    });
  }

  isSyncInProgress = true;
  try {
    const user = await getOrCreateActiveUser();
    const config = user.parserConfig;

    if (!user.accessToken) {
      return NextResponse.json(
        {
          error:
            'Gmail is not connected. Click "Connect Gmail" in the header to authorize read-only access.',
        },
        { status: 401 }
      );
    }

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

    let newApplications = 0;
    let updatedStatuses = 0;

    for (const candidate of candidates) {
      const existingEvent = await prisma.emailEvent.findUnique({
        where: { gmailMessageId: candidate.gmailMessageId },
      });
      if (existingEvent) continue;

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

      let existingApp = await prisma.application.findUnique({
        where: { gmailThreadId: candidate.gmailThreadId },
      });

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
        if (shouldAdvanceStatus(existingApp.status, parsed.status)) {
          await prisma.application.update({
            where: { id: existingApp.id },
            data: {
              status: parsed.status,
              lastUpdatedAt: new Date(candidate.receivedAt),
            },
          });
          updatedStatuses += 1;
        }

        await prisma.emailEvent.create({
          data: {
            applicationId: existingApp.id,
            gmailMessageId: candidate.gmailMessageId,
            direction: candidate.direction,
            subject: candidate.subject,
            sender: candidate.sender,
            recipient: candidate.recipient,
            snippet: candidate.snippet,
            receivedAt: new Date(candidate.receivedAt),
            hasAttachment: candidate.hasAttachment,
            attachmentName: candidate.attachmentName ?? null,
          },
        });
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
              create: {
                gmailMessageId: candidate.gmailMessageId,
                direction: candidate.direction,
                subject: candidate.subject,
                sender: candidate.sender,
                recipient: candidate.recipient,
                snippet: candidate.snippet,
                receivedAt: new Date(candidate.receivedAt),
                hasAttachment: candidate.hasAttachment,
                attachmentName: candidate.attachmentName ?? null,
              },
            },
          },
        });
        newApplications += 1;
      }
    }

    const syncedAt = new Date();
    const hasMore = !user.initialBackfillDone && Boolean(nextPageToken);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastSyncedAt: hasMore ? user.lastSyncedAt : syncedAt,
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
        scannedMessages: candidates.length,
        newApplications,
        updatedStatuses,
        syncedAt: syncedAt.toISOString(),
        hasMore,
      },
      applications,
    });
  } catch (error) {
    console.error('POST /api/sync error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to sync Gmail inbox';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    isSyncInProgress = false;
  }
}
