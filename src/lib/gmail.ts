import { google } from 'googleapis';
import { prisma } from '@/lib/prisma';

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
];

export function createOAuth2Client(origin?: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    (origin
      ? `${origin}/api/auth/google/callback`
      : 'http://localhost:3000/api/auth/google/callback');

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in environment variables.'
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getGoogleAuthUrl(origin?: string): string {
  const oauth2Client = createOAuth2Client(origin);
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: true,
    scope: GMAIL_SCOPES,
  });
}

export interface RawGmailCandidate {
  gmailMessageId: string;
  gmailThreadId: string;
  direction: 'INBOUND' | 'OUTBOUND';
  subject: string;
  sender: string;
  recipient: string;
  snippet: string;
  bodyText: string;
  receivedAt: string;
  hasAttachment: boolean;
  attachmentName?: string;
}

function decodeBase64Url(data?: string | null): string {
  if (!data) return '';
  const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf-8');
}

function extractPlainText(payload: {
  mimeType?: string | null;
  body?: { data?: string | null } | null;
  parts?: Array<{
    mimeType?: string | null;
    body?: { data?: string | null } | null;
    parts?: Array<unknown>;
  }>;
}): string {
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      const text = extractPlainText(part as typeof payload);
      if (text) return text;
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, ' ');
  }
  return '';
}

function findAttachmentName(payload: {
  filename?: string | null;
  parts?: Array<{ filename?: string | null; parts?: Array<unknown> }>;
}): string | undefined {
  if (payload.filename && payload.filename.trim().length > 0) {
    return payload.filename;
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      const found = findAttachmentName(part as typeof payload);
      if (found) return found;
    }
  }
  return undefined;
}

const GMAIL_RETRY_DELAYS_MS = [2000, 4000, 8000];
const BATCH_SIZE = 5;
const BATCH_DELAY_MS = 400;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isGmailRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { status?: number; code?: number; message?: string };
  if (err.status === 429 || err.code === 429) return true;
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('ratelimitexceeded') ||
    msg.includes('userratelimitexceeded') ||
    msg.includes('quota exceeded')
  );
}

async function withGmailRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt <= GMAIL_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (isGmailRateLimitError(error) && attempt < GMAIL_RETRY_DELAYS_MS.length) {
        await sleep(GMAIL_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw error;
    }
  }
  throw new Error('Gmail retry exhausted');
}

export const SYNC_FLOOR_ISO = '2026-12-08T00:00:00+05:30';
export const SYNC_FLOOR_MS = new Date(SYNC_FLOOR_ISO).getTime();

export interface FetchCandidatesResult {
  candidates: RawGmailCandidate[];
  nextPageToken: string | null;
}

export async function fetchCandidateEmails(params: {
  userId: string;
  userEmail: string;
  accessToken: string;
  refreshToken: string | null;
  lookbackDays: number;
  autoScanSentFolder: boolean;
  resumeKeywords: string[];
  ignoredDomains: string[];
  initialBackfillDone: boolean;
  backfillPageToken: string | null;
  lastSyncedAt: Date | null;
  maxCandidates?: number;
}): Promise<FetchCandidatesResult> {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    access_token: params.accessToken,
    refresh_token: params.refreshToken || undefined,
  });

  oauth2Client.on('tokens', async (tokens) => {
    if (tokens.access_token) {
      await prisma.user.update({
        where: { id: params.userId },
        data: {
          accessToken: tokens.access_token,
          ...(tokens.refresh_token ? { refreshToken: tokens.refresh_token } : {}),
          tokenExpiry: tokens.expiry_date
            ? new Date(tokens.expiry_date)
            : undefined,
        },
      });
    }
  });

  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  const maxResults = params.maxCandidates ?? 25;

  const inboundTerms =
    '(application OR interview OR assessment OR "thank you for applying" OR offer OR "unfortunately" OR linkedin OR internshala OR foundit OR wellfound OR unstop)';
  const sentKeywords =
    params.resumeKeywords.length > 0
      ? params.resumeKeywords.map((k) => `"${k}"`).join(' OR ')
      : 'resume OR cv OR portfolio';
  const sentTerms = `(in:sent (has:attachment OR ${sentKeywords}))`;
  const backfillQuery = params.autoScanSentFolder
    ? `((in:inbox ${inboundTerms}) OR ${sentTerms}) -in:trash -in:spam`
    : `(in:inbox ${inboundTerms}) -in:trash -in:spam`;

  let query = backfillQuery;
  let pageToken: string | undefined = params.backfillPageToken ?? undefined;

  if (params.initialBackfillDone) {
    // Phase 2: Incremental sync from Dec 8, 2026 onward
    const floorEpoch = Math.floor(SYNC_FLOOR_MS / 1000);
    const twelveHoursMs = 12 * 60 * 60 * 1000;
    const isSameDayAsFloor =
      params.lastSyncedAt && params.lastSyncedAt.getTime() >= SYNC_FLOOR_MS;
    const lastSyncEpoch = params.lastSyncedAt
      ? Math.floor((params.lastSyncedAt.getTime() - twelveHoursMs) / 1000)
      : 0;
    const afterEpoch = isSameDayAsFloor
      ? floorEpoch
      : Math.max(floorEpoch, lastSyncEpoch);

    const incrementalScope = params.autoScanSentFolder
      ? `(((in:inbox ${inboundTerms}) OR in:sent) -in:trash -in:spam)`
      : `((in:inbox ${inboundTerms}) -in:trash -in:spam)`;

    query = `${incrementalScope} after:${afterEpoch}`;
    pageToken = undefined;
  }

  const res = await withGmailRetry(() =>
    gmail.users.messages.list({
      userId: 'me',
      q: query,
      maxResults,
      pageToken,
    })
  );

  const nextPageToken = !params.initialBackfillDone
    ? (res.data.nextPageToken ?? null)
    : null;

  const allIds = Array.from(
    new Set(
      (res.data.messages ?? [])
        .map((m) => m.id)
        .filter((id): id is string => Boolean(id))
    )
  );

  // Filter out already-ingested gmailMessageIds before fetching full payloads
  const existingEvents =
    allIds.length > 0
      ? await prisma.emailEvent.findMany({
          where: { gmailMessageId: { in: allIds } },
          select: { gmailMessageId: true },
        })
      : [];
  const existingSet = new Set(existingEvents.map((e) => e.gmailMessageId));
  const unprocessedIds = allIds.filter((id) => !existingSet.has(id));

  const candidates: RawGmailCandidate[] = [];
  const seenCandidateIds = new Set<string>();
  const ignored = params.ignoredDomains.map((d) => d.toLowerCase());

  for (let i = 0; i < unprocessedIds.length; i += BATCH_SIZE) {
    const batch = unprocessedIds.slice(i, i + BATCH_SIZE);
    const messages = await Promise.all(
      batch.map((id) =>
        withGmailRetry(() =>
          gmail.users.messages.get({
            userId: 'me',
            id,
            format: 'full',
          })
        ).then((msg) => ({ id, msg }))
      )
    );

    for (const { id, msg } of messages) {
      const headers = msg.data.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
          ?.value ?? '';

      const sender = getHeader('From');
      const recipient = getHeader('To');
      const subject = getHeader('Subject') || '(No Subject)';
      const dateHeader = getHeader('Date');

      const senderLower = sender.toLowerCase();
      const recipientLower = recipient.toLowerCase();
      const labelIds = msg.data.labelIds ?? [];
      const direction: 'INBOUND' | 'OUTBOUND' =
        labelIds.includes('SENT') ||
        senderLower.includes(params.userEmail.toLowerCase())
          ? 'OUTBOUND'
          : 'INBOUND';

      if (
        direction === 'INBOUND' &&
        ignored.some((domain) => senderLower.includes(domain))
      ) {
        continue;
      }

      // Skip self-sent emails; pass all external SENT emails to the classifier
      if (
        direction === 'OUTBOUND' &&
        recipientLower.includes(params.userEmail.toLowerCase())
      ) {
        continue;
      }

      const bodyText = msg.data.payload
        ? extractPlainText(msg.data.payload).slice(0, 3000)
        : '';
      const attachmentName = msg.data.payload
        ? findAttachmentName(msg.data.payload)
        : undefined;

      const internalMs = msg.data.internalDate
        ? Number(msg.data.internalDate)
        : NaN;
      const receivedAt = !Number.isNaN(internalMs)
        ? new Date(internalMs).toISOString()
        : dateHeader
          ? new Date(dateHeader).toISOString()
          : new Date().toISOString();

      const gmailMessageId = msg.data.id || id;
      if (seenCandidateIds.has(gmailMessageId)) {
        continue;
      }
      seenCandidateIds.add(gmailMessageId);

      candidates.push({
        gmailMessageId,
        gmailThreadId: msg.data.threadId || id,
        direction,
        subject,
        sender,
        recipient,
        snippet: msg.data.snippet || '',
        bodyText,
        receivedAt,
        hasAttachment: Boolean(attachmentName),
        attachmentName,
      });
    }

    if (i + BATCH_SIZE < unprocessedIds.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  return { candidates, nextPageToken };
}
