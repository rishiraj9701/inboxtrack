'use client';

import React, { useEffect, useState } from 'react';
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
  onClose: () => void;
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
  onUpdateNotes: (id: string, notes: string) => Promise<void>;
  onDelete: (id: string) => void;
}

export function ApplicationDrawer({
  application,
  onClose,
  onUpdateStatus,
  onUpdateNotes,
  onDelete,
}: ApplicationDrawerProps) {
  const [notes, setNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    if (application) {
      setNotes(application.notes || '');
      setNotesSaved(false);
      setShowFollowUp(false);
      setDraftText(generateFollowUpDraft(application));
      setCopiedDraft(false);
    }
  }, [application]);

  if (!application) return null;

  const gmailUrl = getGmailThreadUrl(application.gmailThreadId);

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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1px]">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Application details"
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-gray-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-[-0.02em] text-[#0A0A0A]">
                {application.company}
              </h2>
              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {application.platform === 'COLD_EMAIL' && (
                  <Send className="h-2.5 w-2.5" />
                )}
                {PLATFORM_LABELS[application.platform]}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">{application.role}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Status + Open in Gmail */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-[#FAFAFA] p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-[#6B7280]">Status</span>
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
                    className="bg-white text-[#0A0A0A]"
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#262626]"
              >
                <span>Open Thread in Gmail</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {application.gmailSubject && (
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                Email Subject
              </div>
              <div className="mt-1 font-medium text-[#111111]">
                {application.gmailSubject}
              </div>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-[#E4E4E7] p-3">
              <div className="text-[11px] text-[#52525B]">Applied On</div>
              <div className="mt-1 font-mono font-medium tabular-nums text-[#111111]">
                {formatShortDate(application.appliedAt)}
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] p-3">
              <div className="text-[11px] text-[#52525B]">Last Updated</div>
              <div className="mt-1 font-mono font-medium tabular-nums text-[#111111]">
                {formatDateTime(application.lastUpdatedAt)}
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] p-3">
              <div className="text-[11px] text-[#52525B]">Location</div>
              <div className="mt-1 font-medium text-[#111111]">
                {application.location || 'Not specified'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] p-3">
              <div className="text-[11px] text-[#52525B]">Contact</div>
              <div className="mt-1 truncate font-medium text-[#111111]">
                {application.contactName || application.contactEmail || '—'}
              </div>
            </div>
          </div>

          {application.gmailThreadId && (
            <div className="flex items-center justify-between rounded-md border border-gray-200 bg-[#FAFAFA] px-3 py-2 text-[11px]">
              <span className="text-[#6B7280]">Gmail Thread ID</span>
              <span className="font-mono tabular-nums text-gray-700">
                {application.gmailThreadId}
              </span>
            </div>
          )}

          {/* Notes */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="app-notes"
                className="text-xs font-medium text-[#0A0A0A]"
              >
                Notes
              </label>
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={isSavingNotes}
                className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#F4F4F5] disabled:opacity-50"
              >
                {notesSaved ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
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
              className="w-full rounded-md border border-gray-200 bg-white p-2.5 text-xs text-[#0A0A0A] placeholder:text-gray-400 focus:border-[#0A0A0A] focus:outline-none"
            />
          </div>

          {/* Follow-up Draft Generator */}
          <div className="rounded-lg border border-gray-200 bg-[#FAFAFA] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#0A0A0A]">
                <Sparkles className="h-3.5 w-3.5 text-gray-600" />
                <span>Follow-Up Email Draft</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFollowUp((prev) => !prev)}
                className="text-xs font-medium text-[#0A0A0A] underline underline-offset-2 hover:text-gray-600"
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
                  className="w-full rounded-md border border-gray-200 bg-white p-2.5 text-xs leading-relaxed text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0A0A0A] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#262626]"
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
            <h3 className="mb-3 text-xs font-medium text-[#0A0A0A]">
              Email Timeline ({application.timeline.length})
            </h3>
            {application.timeline.length === 0 ? (
              <div className="rounded-md border border-dashed border-gray-200 p-4 text-center text-xs text-[#6B7280]">
                No synced Gmail messages for this entry.
              </div>
            ) : (
              <div className="space-y-3">
                {application.timeline.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-md border border-gray-200 bg-white p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0A0A0A]">
                        {evt.direction === 'OUTBOUND' ? (
                          <Send className="h-3 w-3 text-gray-500" />
                        ) : (
                          <Mail className="h-3 w-3 text-gray-500" />
                        )}
                        {evt.direction === 'OUTBOUND' ? 'Sent' : 'Received'}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                        {formatDateTime(evt.receivedAt)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#0A0A0A]">
                      {evt.subject}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6B7280]">
                      {evt.direction === 'OUTBOUND'
                        ? `To: ${evt.recipient}`
                        : `From: ${evt.sender}`}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-gray-700">
                      {evt.snippet}
                    </p>
                    {evt.hasAttachment && evt.attachmentName && (
                      <div className="mt-2 inline-flex items-center gap-1 rounded border border-gray-200 bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] text-gray-700">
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
        <div className="flex items-center justify-between border-t border-gray-200 px-6 py-3">
          <button
            type="button"
            onClick={() => onDelete(application.id)}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Entry</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-[#F4F4F5]"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
