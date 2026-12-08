'use client';

import React, { useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
  ExternalLink,
} from 'lucide-react';
import {
  ApplicationStatus,
  JobApplication,
  SortDirection,
  SortField,
} from '@/types/application';
import {
  PLATFORM_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_DOT_CLASSES,
  STATUS_LABELS,
  formatRelativeTime,
  formatShortDate,
  getGmailThreadUrl,
  needsFollowUp,
} from '@/lib/utils';

interface ApplicationsTableProps {
  applications: JobApplication[];
  connectedEmail?: string;
  followUpThresholdDays: number;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onSelectApplication: (app: JobApplication) => void;
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
}

const PAGE_SIZE = 25;

function getMonogram(company: string): string {
  const words = company
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function ApplicationsTable({
  applications,
  connectedEmail,
  followUpThresholdDays,
  sortField,
  sortDirection,
  onSort,
  onSelectApplication,
  onUpdateStatus,
}: ApplicationsTableProps) {
  const resetKey = `${applications.length}:${sortField}:${sortDirection}`;
  const [pagination, setPagination] = useState({ key: resetKey, page: 1 });

  const totalPages = Math.max(1, Math.ceil(applications.length / PAGE_SIZE));
  const currentPage = pagination.key === resetKey ? pagination.page : 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedApps = applications.slice(startIndex, startIndex + PAGE_SIZE);

  if (applications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E4E4E7] bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#111111]">
          No applications match your filters
        </p>
        <p className="mt-1 text-xs text-[#52525B]">
          Try clearing your search query, switching platform pills, or adding a manual entry.
        </p>
      </div>
    );
  }

  const renderSortHeader = (label: string, field: SortField) => {
    const isActive = sortField === field;
    return (
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 text-left text-[11px] font-medium uppercase tracking-wider transition-colors ${
          isActive ? 'text-[#111111]' : 'text-[#52525B] hover:text-[#111111]'
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown
          className={`h-3 w-3 ${
            isActive
              ? sortDirection === 'asc'
                ? 'rotate-180 text-[#111111]'
                : 'text-[#111111]'
              : 'text-zinc-400'
          }`}
        />
      </button>
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-100/80">
              <th className="px-4 py-3">
                {renderSortHeader('Company & Role', 'company')}
              </th>
              <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                Source
              </th>
              <th className="px-4 py-3">
                {renderSortHeader('Status', 'status')}
              </th>
              <th className="px-4 py-3">
                {renderSortHeader('Applied', 'appliedAt')}
              </th>
              <th className="px-4 py-3">
                {renderSortHeader('Updated', 'lastUpdatedAt')}
              </th>
              <th className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                Thread
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200/80">
            {paginatedApps.map((app) => {
              const showFollowUp = needsFollowUp(app, followUpThresholdDays);
              const gmailUrl = getGmailThreadUrl(
                app.gmailThreadId,
                connectedEmail
              );
              const isActiveStage = ['ASSESSMENT', 'INTERVIEW', 'OFFER'].includes(
                app.status
              );

              return (
                <tr
                  key={app.id}
                  onClick={() => onSelectApplication(app)}
                  className="group cursor-pointer border-l-2 border-l-transparent transition-colors hover:border-l-[#111111] hover:bg-zinc-50/90"
                >
                  {/* Company & Role with Richer 32px Monochrome Monogram */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold tracking-tight transition-colors ${
                          isActiveStage
                            ? 'bg-zinc-900 text-white shadow-xs'
                            : 'border border-zinc-300 bg-zinc-100 text-zinc-900'
                        }`}
                      >
                        {getMonogram(app.company)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[#111111]">
                            {app.company}
                          </span>
                          {showFollowUp && (
                            <span
                              title={`No update in >${followUpThresholdDays} days`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800"
                            >
                              <Clock className="h-2.5 w-2.5" />
                              Follow up
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#52525B]">
                          {app.role}
                          {app.location ? ` · ${app.location}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Source as Subtle Bordered Tag */}
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
                      {app.platform === 'COLD_EMAIL' && (
                        <Send className="h-2.5 w-2.5 text-[#111111]" />
                      )}
                      {PLATFORM_LABELS[app.platform]}
                    </span>
                  </td>

                  {/* Inline Status Select */}
                  <td
                    className="px-4 py-3.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 transition-colors ${STATUS_BADGE_CLASSES[app.status]}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT_CLASSES[app.status]}`}
                      />
                      <select
                        aria-label={`Status for ${app.company}`}
                        value={app.status}
                        onChange={(e) =>
                          onUpdateStatus(
                            app.id,
                            e.target.value as ApplicationStatus
                          )
                        }
                        className="cursor-pointer bg-transparent text-[11px] font-medium focus:outline-none"
                      >
                        {Object.entries(STATUS_LABELS).map(([key, label]) => (
                          <option
                            key={key}
                            value={key}
                            className="bg-white text-[#111111]"
                          >
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>

                  {/* Applied Date */}
                  <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#52525B]">
                    {formatShortDate(app.appliedAt)}
                  </td>

                  {/* Last Updated */}
                  <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#52525B]">
                    {formatRelativeTime(app.lastUpdatedAt)}
                  </td>

                  {/* Gmail Link Pill */}
                  <td
                    className="px-4 py-3.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {gmailUrl ? (
                      <a
                        href={gmailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700 transition-colors hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
                      >
                        <span>Gmail</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="font-mono text-[11px] text-zinc-400">
                        Manual
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {applications.length > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5 text-xs text-[#52525B]">
          <span className="font-mono text-[11px] tabular-nums">
            Showing {startIndex + 1}–
            {Math.min(startIndex + PAGE_SIZE, applications.length)} of{' '}
            {applications.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() =>
                setPagination({ key: resetKey, page: Math.max(1, safePage - 1) })
              }
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono text-[11px] tabular-nums text-[#52525B]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() =>
                setPagination({
                  key: resetKey,
                  page: Math.min(totalPages, safePage + 1),
                })
              }
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
