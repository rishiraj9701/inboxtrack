'use client';

import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  Send,
  Paperclip,
  Copy,
  Check,
  Trash2,
  Mail,
  Sparkles,
} from 'lucide-react';
import { ApplicationStatus, JobApplication } from '@/types/application';
import {
  PLATFORM_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  formatDateTime,
  formatShortDate,
  generateFollowUpDraft,
  getGmailThreadUrl,
} from '@/lib/utils';

interface ApplicationDrawerProps {
  application: JobApplication | null;
  connectedEmail?: string;
  onClose: () => void;
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
  onUpdateNotes: (id: string, notes: string) => Promise<void>;
  onDelete: (id: string) => void;
}

export function ApplicationDrawer({
  application,
  connectedEmail,
  onClose,
  onUpdateStatus,
  onUpdateNotes,
  onDelete,
}: ApplicationDrawerProps) {
  const [notes, setNotes] = useState(application?.notes || '');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [draftText, setDraftText] = useState(() =>
    application ? generateFollowUpDraft(application) : ''
  );
  const [copiedDraft, setCopiedDraft] = useState(false);

  if (!application) return null;

  const gmailUrl = getGmailThreadUrl(application.gmailThreadId, connectedEmail);

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    await onUpdateNotes(application.id, notes);
    setIsSavingNotes(false);
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 2000);
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Application details"
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-zinc-800 bg-zinc-900 shadow-2xl"
      >
        {/* Dark-Accented Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 bg-[#111111] px-6 py-4 text-white">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-white">
                {application.company}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                {application.platform === 'COLD_EMAIL' && (
                  <Send className="h-2.5 w-2.5" />
                )}
                {PLATFORM_LABELS[application.platform]}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">{application.role}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Status + Open in Gmail */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-zinc-400">Status</span>
              <select
                aria-label="Override application status"
                value={application.status}
                onChange={(e) =>
                  onUpdateStatus(
                    application.id,
                    e.target.value as ApplicationStatus
                  )
                }
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium focus:outline-none ${STATUS_BADGE_CLASSES[application.status]}`}
              >
                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                  <option
                    key={key}
                    value={key}
                    className="bg-zinc-900 text-zinc-100"
                  >
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {gmailUrl && (
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                <span>Open Thread in Gmail</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {application.gmailSubject && (
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Email Subject
              </div>
              <div className="mt-1 font-medium text-zinc-100">
                {application.gmailSubject}
              </div>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
              <div className="text-[11px] text-zinc-400">Applied On</div>
              <div className="mt-1 font-mono font-medium tabular-nums text-zinc-100">
                {formatShortDate(application.appliedAt)}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
              <div className="text-[11px] text-zinc-400">Last Updated</div>
              <div className="mt-1 font-mono font-medium tabular-nums text-zinc-100">
                {formatDateTime(application.lastUpdatedAt)}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
              <div className="text-[11px] text-zinc-400">Location</div>
              <div className="mt-1 font-medium text-zinc-100">
                {application.location || 'Not specified'}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
              <div className="text-[11px] text-zinc-400">Contact</div>
              <div className="mt-1 truncate font-medium text-zinc-100">
                {application.contactName || application.contactEmail || '—'}
              </div>
            </div>
          </div>

          {application.gmailThreadId && (
            <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-[11px]">
              <span className="text-zinc-400">Gmail Thread ID</span>
              <span className="font-mono tabular-nums text-zinc-300">
                {application.gmailThreadId}
              </span>
            </div>
          )}

          {/* Notes */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="app-notes"
                className="text-xs font-medium text-zinc-100"
              >
                Notes
              </label>
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={isSavingNotes}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-100 transition-colors hover:bg-zinc-800 disabled:opacity-50"
              >
                {notesSaved ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>{isSavingNotes ? 'Saving…' : 'Save Notes'}</span>
                )}
              </button>
            </div>
            <textarea
              id="app-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add interview prep, recruiter feedback, or referral details…"
              className="w-full rounded-md border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          {/* Follow-up Draft Generator */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-100">
                <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                <span>Follow-Up Email Draft</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFollowUp((prev) => !prev)}
                className="text-xs font-medium text-zinc-200 underline underline-offset-2 hover:text-zinc-400"
              >
                {showFollowUp ? 'Hide Draft' : 'Generate Draft'}
              </button>
            </div>

            {showFollowUp && (
              <div className="mt-3 space-y-2">
                <textarea
                  rows={7}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="w-full rounded-md border border-zinc-800 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 focus:border-zinc-500 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
                  >
                    {copiedDraft ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Draft</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Email Timeline */}
          <div>
            <h3 className="mb-3 text-xs font-medium text-zinc-100">
              Email Timeline ({application.timeline.length})
            </h3>
            {application.timeline.length === 0 ? (
              <div className="rounded-md border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-400">
                No synced Gmail messages for this entry.
              </div>
            ) : (
              <div className="space-y-3">
                {application.timeline.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-md border border-zinc-800 bg-zinc-950/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-100">
                        {evt.direction === 'OUTBOUND' ? (
                          <Send className="h-3 w-3 text-zinc-400" />
                        ) : (
                          <Mail className="h-3 w-3 text-zinc-400" />
                        )}
                        {evt.direction === 'OUTBOUND' ? 'Sent' : 'Received'}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                        {formatDateTime(evt.receivedAt)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-zinc-100">
                      {evt.subject}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {evt.direction === 'OUTBOUND'
                        ? `To: ${evt.recipient}`
                        : `From: ${evt.sender}`}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                      {evt.snippet}
                    </p>
                    {evt.hasAttachment && evt.attachmentName && (
                      <div className="mt-2 inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                        <Paperclip className="h-2.5 w-2.5" />
                        <span>{evt.attachmentName}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 px-6 py-3">
          <button
            type="button"
            onClick={() => onDelete(application.id)}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Entry</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
