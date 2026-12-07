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

export async function fetchCandidateEmails(params: {
  userId: string;
  userEmail: string;
  accessToken: string;
  refreshToken: string | null;
  lookbackDays: number;
  autoScanSentFolder: boolean;
  resumeKeywords: string[];
  ignoredDomains: string[];
  maxCandidates?: number;
}): Promise<RawGmailCandidate[]> {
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
          refreshToken: tokens.refresh_token ?? params.refreshToken,
          tokenExpiry: tokens.expiry_date
            ? new Date(tokens.expiry_date)
            : undefined,
        },
      });
    }
  });

  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  const maxResults = params.maxCandidates ?? 15;

  const inboundQuery = `newer_than:${params.lookbackDays}d (application OR interview OR assessment OR "thank you for applying" OR offer OR "unfortunately" OR linkedin OR internshala OR foundit OR wellfound OR unstop)`;
  const sentKeywords =
    params.resumeKeywords.length > 0
      ? params.resumeKeywords.map((k) => `"${k}"`).join(' OR ')
      : 'resume OR cv OR portfolio';
  const sentQuery = `in:sent newer_than:${params.lookbackDays}d (has:attachment OR ${sentKeywords})`;

  const messageIds = new Set<string>();

  const collectPaginatedIds = async (q: string) => {
    let pageToken: string | undefined;
    while (messageIds.size < maxResults) {
      const res = await withGmailRetry(() =>
        gmail.users.messages.list({
          userId: 'me',
          q,
          maxResults: Math.min(50, maxResults - messageIds.size),
          pageToken,
        })
      );
      for (const m of res.data.messages ?? []) {
        if (m.id) messageIds.add(m.id);
      }
      pageToken = res.data.nextPageToken ?? undefined;
      if (!pageToken) break;
    }
  };

  await collectPaginatedIds(inboundQuery);
  if (params.autoScanSentFolder && messageIds.size < maxResults) {
    await collectPaginatedIds(sentQuery);
  }

  // Filter out already-ingested gmailMessageIds before fetching full payloads
  const allIds = Array.from(messageIds);
  const existingEvents =
    allIds.length > 0
      ? await prisma.emailEvent.findMany({
          where: { gmailMessageId: { in: allIds } },
          select: { gmailMessageId: true },
        })
      : [];
  const existingSet = new Set(existingEvents.map((e) => e.gmailMessageId));
  const unprocessedIds = allIds
    .filter((id) => !existingSet.has(id))
    .slice(0, maxResults);

  const candidates: RawGmailCandidate[] = [];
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
      if (ignored.some((domain) => senderLower.includes(domain))) {
        continue;
      }

      const labelIds = msg.data.labelIds ?? [];
      const direction: 'INBOUND' | 'OUTBOUND' =
        labelIds.includes('SENT') ||
        senderLower.includes(params.userEmail.toLowerCase())
          ? 'OUTBOUND'
          : 'INBOUND';

      const bodyText = msg.data.payload
        ? extractPlainText(msg.data.payload).slice(0, 3000)
        : '';
      const attachmentName = msg.data.payload
        ? findAttachmentName(msg.data.payload)
        : undefined;

      candidates.push({
        gmailMessageId: msg.data.id || id,
        gmailThreadId: msg.data.threadId || id,
        direction,
        subject,
        sender,
        recipient,
        snippet: msg.data.snippet || '',
        bodyText,
        receivedAt: dateHeader
          ? new Date(dateHeader).toISOString()
          : new Date().toISOString(),
        hasAttachment: Boolean(attachmentName),
        attachmentName,
      });
    }

    if (i + BATCH_SIZE < unprocessedIds.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  return candidates;
}
