'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Clock, Send } from 'lucide-react';
import { ApplicationStatus, JobApplication } from '@/types/application';
import {
  PLATFORM_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  formatRelativeTime,
  needsFollowUp,
} from '@/lib/utils';

interface KanbanBoardProps {
  applications: JobApplication[];
  followUpThresholdDays: number;
  onSelectApplication: (app: JobApplication) => void;
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
}

const KANBAN_COLUMNS: ApplicationStatus[] = [
  'APPLIED',
  'ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
];

export function KanbanBoard({
  applications,
  followUpThresholdDays,
  onSelectApplication,
  onUpdateStatus,
}: KanbanBoardProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {KANBAN_COLUMNS.map((status, colIndex) => {
        const items = applications.filter((a) => a.status === status);

        return (
          <div
            key={status}
            className="flex min-h-[420px] flex-col rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
          >
            {/* Column Header */}
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASSES[status]}`}
              >
                {STATUS_LABELS[status]}
              </span>
              <span className="font-mono text-xs tabular-nums text-zinc-400">
                {items.length}
              </span>
            </div>

            {/* Cards */}
            <div className="flex flex-1 flex-col gap-2">
              {items.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-zinc-800 p-4 text-center text-[11px] text-zinc-500">
                  No applications
                </div>
              ) : (
                items.map((app) => {
                  const showFollowUp = needsFollowUp(app, followUpThresholdDays);
                  const prevStatus =
                    colIndex > 0 ? KANBAN_COLUMNS[colIndex - 1] : null;
                  const nextStatus =
                    colIndex < KANBAN_COLUMNS.length - 1
                      ? KANBAN_COLUMNS[colIndex + 1]
                      : null;

                  return (
                    <div
                      key={app.id}
                      onClick={() => onSelectApplication(app)}
                      className="group cursor-pointer rounded-md border border-zinc-800 bg-zinc-900 p-3 transition-colors hover:border-zinc-700"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-semibold text-zinc-100">
                            {app.company}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-zinc-400">
                            {app.role}
                          </p>
                        </div>
                        {showFollowUp && (
                          <span
                            title="Needs follow-up"
                            className="inline-flex shrink-0 items-center rounded-full border border-amber-500/30 bg-amber-500/15 p-1 text-amber-300"
                          >
                            <Clock className="h-3 w-3" />
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                          {app.platform === 'COLD_EMAIL' && (
                            <Send className="h-2.5 w-2.5" />
                          )}
                          {PLATFORM_LABELS[app.platform]}
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                          {formatRelativeTime(app.lastUpdatedAt)}
                        </span>
                      </div>

                      {/* Quick Stage Move */}
                      <div
                        className="mt-2.5 flex items-center justify-between border-t border-zinc-800 pt-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={!prevStatus}
                          onClick={() =>
                            prevStatus && onUpdateStatus(app.id, prevStatus)
                          }
                          title={
                            prevStatus
                              ? `Move to ${STATUS_LABELS[prevStatus]}`
                              : undefined
                          }
                          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:invisible"
                        >
                          <ChevronLeft className="h-3 w-3" />
                          <span>Prev</span>
                        </button>
                        <button
                          type="button"
                          disabled={!nextStatus}
                          onClick={() =>
                            nextStatus && onUpdateStatus(app.id, nextStatus)
                          }
                          title={
                            nextStatus
                              ? `Move to ${STATUS_LABELS[nextStatus]}`
                              : undefined
                          }
                          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:invisible"
                        >
                          <span>Next</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
