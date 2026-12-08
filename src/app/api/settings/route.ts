import { connection, NextRequest, NextResponse } from 'next/server';
import { getOrCreateActiveUser, prisma } from '@/lib/prisma';
import { ParserSettings } from '@/types/application';

function formatSettingsResponse(
  user: Awaited<ReturnType<typeof getOrCreateActiveUser>>
): ParserSettings {
  const cfg = user.parserConfig;
  return {
    gmailConnected: Boolean(user.accessToken),
    connectedEmail: user.accessToken ? user.email : '',
    lookbackDays: cfg?.lookbackDays ?? 60,
    autoScanSentFolder: cfg?.autoScanSentFolder ?? true,
    resumeKeywords: cfg ? (JSON.parse(cfg.resumeKeywords) as string[]) : [],
    ignoredDomains: cfg ? (JSON.parse(cfg.ignoredDomains) as string[]) : [],
    followUpThresholdDays: cfg?.followUpThresholdDays ?? 10,
    lastSyncedAt: user.lastSyncedAt ? user.lastSyncedAt.toISOString() : null,
  };
}

export async function GET() {
  await connection();
  try {
    const user = await getOrCreateActiveUser();
    return NextResponse.json(formatSettingsResponse(user));
  } catch (error) {
    console.error('GET /api/settings error:', error);
    return NextResponse.json(
      { error: 'Failed to load settings' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getOrCreateActiveUser();
    const patch = (await request.json()) as Partial<ParserSettings>;

    await prisma.parserConfig.upsert({
      where: { userId: user.id },
      update: {
        lookbackDays: patch.lookbackDays,
        autoScanSentFolder: patch.autoScanSentFolder,
        resumeKeywords: patch.resumeKeywords
          ? JSON.stringify(patch.resumeKeywords)
          : undefined,
        ignoredDomains: patch.ignoredDomains
          ? JSON.stringify(patch.ignoredDomains)
          : undefined,
        followUpThresholdDays: patch.followUpThresholdDays,
      },
      create: {
        userId: user.id,
        lookbackDays: patch.lookbackDays ?? 60,
        autoScanSentFolder: patch.autoScanSentFolder ?? true,
        resumeKeywords: JSON.stringify(patch.resumeKeywords ?? []),
        ignoredDomains: JSON.stringify(patch.ignoredDomains ?? []),
        followUpThresholdDays: patch.followUpThresholdDays ?? 10,
      },
    });

    const refreshed = await getOrCreateActiveUser();
    return NextResponse.json(formatSettingsResponse(refreshed));
  } catch (error) {
    console.error('PATCH /api/settings error:', error);
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { action?: string };
    if (body.action === 'resetBackfill') {
      const user = await getOrCreateActiveUser();
      await prisma.user.update({
        where: { id: user.id },
        data: {
          initialBackfillDone: false,
          backfillPageToken: null,
        },
      });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/settings error:', error);
    return NextResponse.json(
      { error: 'Failed to reset backfill state' },
      { status: 500 }
    );
  }
}
