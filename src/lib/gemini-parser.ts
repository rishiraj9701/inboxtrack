import { GoogleGenAI, Type } from '@google/genai';
import { ApplicationPlatform, ApplicationStatus } from '@/types/application';
import { RawGmailCandidate } from '@/lib/gmail';

export interface ParsedEmailResult {
  isJobRelated: boolean;
  company: string;
  role: string;
  platform: ApplicationPlatform;
  status: ApplicationStatus;
  location?: string;
  compensation?: string;
  contactName?: string;
  contactEmail?: string;
  summary: string;
}

const RATE_LIMIT_DELAY_MS = 1500;
const MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'] as const;
const RETRY_DELAYS_MS = [2000, 4000, 8000];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { status?: number; message?: string };
  if (err.status === 503 || err.status === 429) return true;
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('unavailable') ||
    msg.includes('rate limit') ||
    msg.includes('high demand')
  );
}

export async function parseEmailWithGemini(
  candidate: RawGmailCandidate
): Promise<ParsedEmailResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in environment variables.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = `Analyze this email and determine if it is a job application confirmation, recruiter reply, assessment, interview invite, offer, rejection, or outbound cold job application email.

Direction: ${candidate.direction}
From: ${candidate.sender}
To: ${candidate.recipient}
Subject: ${candidate.subject}
Attachment: ${candidate.attachmentName || 'None'}
Snippet: ${candidate.snippet}
Body: ${candidate.bodyText.slice(0, 1500)}

Rules:
- Infer the company name from the sender's email domain (e.g., hr@acmecorp.in -> "Acme Corp", careers@stripe.com -> "Stripe"), email signature, or subject line. Avoid returning "Unknown Company" or "Not Specified" whenever a domain or signature is present.
- If Direction is OUTBOUND and it is a cold email applying for a job (especially with a resume/CV attachment), ALWAYS set platform to COLD_EMAIL (never MANUAL) and status to APPLIED.
- Map job boards accurately: LINKEDIN, INTERNSHALA, FOUNDIT, WELLFOUND, UNSTOP, COMPANY_PORTAL, COLD_EMAIL, or MANUAL.
- Map status accurately: APPLIED, ASSESSMENT, INTERVIEW, OFFER, REJECTED, or GHOSTED.
- If this is a newsletter, marketing email, or unrelated to a specific job application, set isJobRelated to false.`;

  let responseText: string | undefined;

  for (const model of MODEL_CHAIN) {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isJobRelated: { type: Type.BOOLEAN },
                company: { type: Type.STRING },
                role: { type: Type.STRING },
                platform: {
                  type: Type.STRING,
                  enum: [
                    'LINKEDIN',
                    'INTERNSHALA',
                    'FOUNDIT',
                    'WELLFOUND',
                    'UNSTOP',
                    'COMPANY_PORTAL',
                    'COLD_EMAIL',
                    'MANUAL',
                  ],
                },
                status: {
                  type: Type.STRING,
                  enum: [
                    'APPLIED',
                    'ASSESSMENT',
                    'INTERVIEW',
                    'OFFER',
                    'REJECTED',
                    'GHOSTED',
                  ],
                },
                location: { type: Type.STRING },
                compensation: { type: Type.STRING },
                contactName: { type: Type.STRING },
                contactEmail: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: [
                'isJobRelated',
                'company',
                'role',
                'platform',
                'status',
                'summary',
              ],
            },
          },
        });

        responseText = response.text;
        break;
      } catch (error) {
        if (isRetryableGeminiError(error) && attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        if (isRetryableGeminiError(error)) {
          // Try next model in MODEL_CHAIN
          break;
        }
        throw error;
      }
    }

    if (responseText !== undefined) {
      break;
    }
  }

  await sleep(RATE_LIMIT_DELAY_MS);

  if (!responseText) return null;

  try {
    return JSON.parse(responseText) as ParsedEmailResult;
  } catch {
    return null;
  }
}
