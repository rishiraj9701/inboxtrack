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
  viewMode,
  onChangeFilters,
  onChangeViewMode,
  onOpenAddModal,
}: FilterBarProps) {
  return (
    <div className="space-y-3">
      {/* Top row: Search + Status + Sort + View Toggle + Manual Entry */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              placeholder="Search company, role, or notes…"
              className="h-8 w-full rounded-md border border-gray-200 bg-white pr-7 pl-8 text-xs text-[#0A0A0A] placeholder:text-gray-400 focus:border-[#0A0A0A] focus:outline-none"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onChangeFilters({ search: '' })}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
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
            className="h-8 rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-700 focus:border-[#0A0A0A] focus:outline-none"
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
            className="h-8 rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-700 focus:border-[#0A0A0A] focus:outline-none"
          >
            <option value="lastUpdatedAt:desc">Recently Updated</option>
            <option value="appliedAt:desc">Newest Applied</option>
            <option value="appliedAt:asc">Oldest Applied</option>
            <option value="company:asc">Company (A–Z)</option>
          </select>
        </div>

        {/* Right: View toggle + Add Manual */}
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <div className="inline-flex rounded-md border border-gray-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-gray-600 hover:bg-[#F4F4F5]'
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('kanban')}
              className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-gray-600 hover:bg-[#F4F4F5]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0A0A0A] px-3 text-xs font-medium text-white transition-colors hover:bg-[#262626]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Manual Entry</span>
          </button>
        </div>
      </div>

      {/* Bottom row: Platform filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {PLATFORM_PILLS.map((pill) => {
          const active = filters.platform === pill.value;
          const isCold = pill.value === 'COLD_EMAIL';
          return (
            <button
              key={pill.value}
              type="button"
              onClick={() => onChangeFilters({ platform: pill.value })}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-[#F4F4F5]'
              }`}
            >
              {isCold && <Send className="h-2.5 w-2.5" />}
              <span>{pill.label || PLATFORM_LABELS[pill.value as ApplicationPlatform]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
