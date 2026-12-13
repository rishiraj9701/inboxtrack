'use client';

import React from 'react';
import {
  Search,
  Plus,
  LayoutGrid,
  Table as TableIcon,
  Send,
  X,
} from 'lucide-react';
import {
  ApplicationFilters,
  ApplicationPlatform,
  SortField,
} from '@/types/application';
import { PLATFORM_LABELS, STATUS_LABELS } from '@/lib/utils';

interface FilterBarProps {
  filters: ApplicationFilters;
  platformCounts: Record<string, number>;
  totalCount: number;
  viewMode: 'table' | 'kanban';
  onChangeFilters: (patch: Partial<ApplicationFilters>) => void;
  onChangeViewMode: (mode: 'table' | 'kanban') => void;
  onOpenAddModal: () => void;
}

const PLATFORM_PILLS: Array<{ value: ApplicationPlatform | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'COLD_EMAIL', label: 'Cold Email (Sent)' },
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'COMPANY_PORTAL', label: 'Company Portal' },
  { value: 'WELLFOUND', label: 'Wellfound' },
  { value: 'INTERNSHALA', label: 'Internshala' },
  { value: 'FOUNDIT', label: 'Foundit' },
  { value: 'UNSTOP', label: 'Unstop' },
  { value: 'MANUAL', label: 'Manual' },
];

export function FilterBar({
  filters,
  platformCounts,
  totalCount,
  viewMode,
  onChangeFilters,
  onChangeViewMode,
  onOpenAddModal,
}: FilterBarProps) {
  return (
    <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-3.5 shadow-sm">
      {/* Unified Filter Toolbar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              placeholder="Search company, role, or notes…"
              className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 pr-8 pl-9 text-xs text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-zinc-500 focus:bg-zinc-950 focus:outline-none"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onChangeFilters({ search: '' })}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Status Dropdown */}
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) =>
              onChangeFilters({
                status: e.target.value as ApplicationFilters['status'],
              })
            }
            className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-200 transition-colors focus:border-zinc-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Pipeline</option>
            <option value="NEEDS_FOLLOW_UP">Needs Follow-Up</option>
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          {/* Sort Selector */}
          <select
            aria-label="Sort applications"
            value={`${filters.sortField}:${filters.sortDirection}`}
            onChange={(e) => {
              const [sortField, sortDirection] = e.target.value.split(':') as [
                SortField,
                'asc' | 'desc',
              ];
              onChangeFilters({ sortField, sortDirection });
            }}
            className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-200 transition-colors focus:border-zinc-500 focus:outline-none"
          >
            <option value="lastUpdatedAt:desc">Recently Updated</option>
            <option value="appliedAt:desc">Newest Applied</option>
            <option value="appliedAt:asc">Oldest Applied</option>
            <option value="company:asc">Company (A–Z)</option>
          </select>
        </div>

        {/* Right: Segmented View Toggle + Manual Entry */}
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <div className="inline-flex h-9 items-center rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-zinc-100 text-zinc-950 shadow-xs'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('kanban')}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-zinc-100 text-zinc-950 shadow-xs'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 text-xs font-medium text-zinc-950 shadow-xs transition-colors hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Manual Entry</span>
          </button>
        </div>
      </div>

      {/* Platform Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-800 pt-2.5">
        {PLATFORM_PILLS.map((pill) => {
          const active = filters.platform === pill.value;
          const isCold = pill.value === 'COLD_EMAIL';
          const count =
            pill.value === 'ALL' ? totalCount : (platformCounts[pill.value] ?? 0);

          return (
            <button
              key={pill.value}
              type="button"
              onClick={() => onChangeFilters({ platform: pill.value })}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-all duration-150 ${
                active
                  ? 'border-zinc-100 bg-zinc-100 text-zinc-950 shadow-xs'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              {isCold && <Send className="h-2.5 w-2.5" />}
              <span>
                {pill.label || PLATFORM_LABELS[pill.value as ApplicationPlatform]}
              </span>
              <span
                className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold tabular-nums ${
                  active
                    ? 'bg-zinc-950 text-zinc-100'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
