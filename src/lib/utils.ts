import { ApplicationPlatform, ApplicationStatus, JobApplication } from '@/types/application';

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  GHOSTED: 'Ghosted',
};

export const STATUS_BADGE_CLASSES: Record<ApplicationStatus, string> = {
  APPLIED: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  ASSESSMENT: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  INTERVIEW: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  OFFER: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  REJECTED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  GHOSTED: 'bg-zinc-800 text-zinc-400 border-zinc-700',
};

export const STATUS_DOT_CLASSES: Record<ApplicationStatus, string> = {
  APPLIED: 'bg-indigo-500',
  ASSESSMENT: 'bg-sky-500',
  INTERVIEW: 'bg-amber-500',
  OFFER: 'bg-emerald-500',
  REJECTED: 'bg-rose-500',
  GHOSTED: 'bg-neutral-400',
};

export const PLATFORM_LABELS: Record<ApplicationPlatform, string> = {
  LINKEDIN: 'LinkedIn',
  INTERNSHALA: 'Internshala',
  FOUNDIT: 'Foundit',
  WELLFOUND: 'Wellfound',
  UNSTOP: 'Unstop',
  COMPANY_PORTAL: 'Company Portal',
  COLD_EMAIL: 'Cold Email (Sent)',
  MANUAL: 'Manual',
};

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths}mo ago`;
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function daysSince(isoDate: string): number {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function needsFollowUp(
  app: JobApplication,
  thresholdDays = 10
): boolean {
  if (app.status !== 'APPLIED' && app.status !== 'ASSESSMENT') {
    return false;
  }
  return daysSince(app.lastUpdatedAt) >= thresholdDays;
}

export function getGmailThreadUrl(
  threadId?: string,
  userEmail?: string
): string | null {
  if (!threadId) return null;
  if (userEmail) {
    return `https://mail.google.com/mail/?authuser=${encodeURIComponent(
      userEmail
    )}#all/${threadId}`;
  }
  return `https://mail.google.com/mail/u/0/#all/${threadId}`;
}

export function generateFollowUpDraft(app: JobApplication): string {
  const greeting = app.contactName ? `Hi ${app.contactName.split(' ')[0]},` : 'Hi there,';
  const days = daysSince(app.appliedAt);
  return `${greeting}

I hope you're doing well. I'm following up on my application for the ${app.role} position at ${app.company}, which I submitted ${days} days ago.

I remain very enthusiastic about the opportunity to contribute to your team and would love to know if there are any updates regarding the next steps in the hiring process.

Thank you for your time and consideration.

Best regards,
[Your Name]`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
