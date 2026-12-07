'use client';

import React from 'react';
import {
  ArrowUpDown,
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
  STATUS_LABELS,
  formatRelativeTime,
  formatShortDate,
  getGmailThreadUrl,
  needsFollowUp,
} from '@/lib/utils';

interface ApplicationsTableProps {
  applications: JobApplication[];
  followUpThresholdDays: number;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onSelectApplication: (app: JobApplication) => void;
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
}

export function ApplicationsTable({
  applications,
  followUpThresholdDays,
  sortField,
  sortDirection,
  onSort,
  onSelectApplication,
  onUpdateStatus,
}: ApplicationsTableProps) {
  if (applications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#0A0A0A]">
          No applications match your filters
        </p>
        <p className="mt-1 text-xs text-[#6B7280]">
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
          isActive ? 'text-[#0A0A0A]' : 'text-[#6B7280] hover:text-[#0A0A0A]'
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown
          className={`h-3 w-3 ${
            isActive
              ? sortDirection === 'asc'
                ? 'rotate-180 text-[#0A0A0A]'
                : 'text-[#0A0A0A]'
              : 'text-gray-400'
          }`}
        />
      </button>
    );
  };

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-gray-200 bg-[#FAFAFA]">
              <th className="px-4 py-2.5">{renderSortHeader('Company & Role', 'company')}</th>
              <th className="px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
                Source
              </th>
              <th className="px-4 py-2.5">{renderSortHeader('Status', 'status')}</th>
              <th className="px-4 py-2.5">{renderSortHeader('Applied', 'appliedAt')}</th>
              <th className="px-4 py-2.5">{renderSortHeader('Updated', 'lastUpdatedAt')}</th>
              <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
                Thread
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {applications.map((app) => {
              const showFollowUp = needsFollowUp(app, followUpThresholdDays);
              const gmailUrl = getGmailThreadUrl(app.gmailThreadId);

              return (
                <tr
                  key={app.id}
                  onClick={() => onSelectApplication(app)}
                  className="cursor-pointer transition-colors hover:bg-[#F4F4F5]/70"
                >
                  {/* Company & Role */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#0A0A0A]">
                        {app.company}
                      </span>
                      {showFollowUp && (
                        <span
                          title={`No update in >${followUpThresholdDays} days`}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800"
                        >
                          <Clock className="h-2.5 w-2.5" />
                          Follow up
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[#6B7280]">
                      {app.role}
                      {app.location ? ` · ${app.location}` : ''}
                    </div>
                  </td>

                  {/* Platform */}
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {app.platform === 'COLD_EMAIL' && (
                        <Send className="h-2.5 w-2.5 text-slate-600" />
                      )}
                      {PLATFORM_LABELS[app.platform]}
                    </span>
                  </td>

                  {/* Inline Status Select */}
                  <td
                    className="px-4 py-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`Status for ${app.company}`}
                      value={app.status}
                      onChange={(e) =>
                        onUpdateStatus(app.id, e.target.value as ApplicationStatus)
                      }
                      className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium focus:outline-none ${STATUS_BADGE_CLASSES[app.status]}`}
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
                  </td>

                  {/* Applied Date */}
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#6B7280]">
                    {formatShortDate(app.appliedAt)}
                  </td>

                  {/* Last Updated */}
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#6B7280]">
                    {formatRelativeTime(app.lastUpdatedAt)}
                  </td>

                  {/* Gmail Link */}
                  <td
                    className="px-4 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {gmailUrl ? (
                      <a
                        href={gmailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] text-gray-600 transition-colors hover:bg-gray-200/70 hover:text-[#0A0A0A]"
                      >
                        <span>Gmail</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="font-mono text-[11px] text-gray-400">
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
    </div>
  );
}
