import { connection, NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ParserSettings } from '@/types/application';

const DEFAULT_PUBLIC_SETTINGS: ParserSettings = {
  gmailConnected: false,
  connectedEmail: '',
  lookbackDays: 60,
  autoScanSentFolder: true,
  resumeKeywords: ['resume', 'cv', 'portfolio', 'application for', 'interested in'],
  ignoredDomains: ['newsletter.linkedin.com', 'noreply@glassdoor.com', 'marketing@unstop.com'],
  followUpThresholdDays: 10,
  lastSyncedAt: null,
};

function formatSettingsResponse(
  user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>
): ParserSettings {
  const cfg = user.parserConfig;
  return {
    gmailConnected: Boolean(user.accessToken),
    connectedEmail: user.accessToken ? user.email : '',
    lookbackDays: cfg?.lookbackDays ?? 60,
    autoScanSentFolder: cfg?.autoScanSentFolder ?? true,
    resumeKeywords: cfg
      ? (JSON.parse(cfg.resumeKeywords) as string[])
      : DEFAULT_PUBLIC_SETTINGS.resumeKeywords,
    ignoredDomains: cfg
      ? (JSON.parse(cfg.ignoredDomains) as string[])
      : DEFAULT_PUBLIC_SETTINGS.ignoredDomains,
    followUpThresholdDays: cfg?.followUpThresholdDays ?? 10,
    lastSyncedAt: user.lastSyncedAt ? user.lastSyncedAt.toISOString() : null,
  };
}

export async function GET() {
  await connection();
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(DEFAULT_PUBLIC_SETTINGS);
    }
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
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sign in with Google to modify data' },
        { status: 401 }
      );
    }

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

    const refreshed = await getSessionUser();
    return NextResponse.json(
      refreshed ? formatSettingsResponse(refreshed) : DEFAULT_PUBLIC_SETTINGS
    );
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
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sign in with Google to modify data' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as { action?: string };
    if (body.action === 'resetBackfill') {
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
