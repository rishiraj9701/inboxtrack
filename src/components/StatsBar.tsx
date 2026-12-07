'use client';

import React from 'react';
import { JobApplication, ApplicationFilters } from '@/types/application';
import { needsFollowUp } from '@/lib/utils';

interface StatsBarProps {
  applications: JobApplication[];
  followUpThresholdDays: number;
  activeStatusFilter: ApplicationFilters['status'];
  onSelectStatusFilter: (status: ApplicationFilters['status']) => void;
}

export function StatsBar({
  applications,
  followUpThresholdDays,
  activeStatusFilter,
  onSelectStatusFilter,
}: StatsBarProps) {
  const totalApplied = applications.length;
  const activePipeline = applications.filter((a) =>
    ['ASSESSMENT', 'INTERVIEW', 'OFFER'].includes(a.status)
  ).length;

  const respondedCount = applications.filter((a) =>
    ['ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED'].includes(a.status)
  ).length;
  const responseRate =
    totalApplied > 0 ? Math.round((respondedCount / totalApplied) * 100) : 0;

  const followUpCount = applications.filter((a) =>
    needsFollowUp(a, followUpThresholdDays)
  ).length;

  const cards: Array<{
    label: string;
    value: string | number;
    subtext: string;
    filterValue?: ApplicationFilters['status'];
    isActive?: boolean;
  }> = [
    {
      label: 'Total Applied',
      value: totalApplied,
      subtext: 'All tracked roles',
      filterValue: 'ALL',
      isActive: activeStatusFilter === 'ALL',
    },
    {
      label: 'Active Pipeline',
      value: activePipeline,
      subtext: 'Assessment, Interview & Offer',
      filterValue: 'ACTIVE',
      isActive: activeStatusFilter === 'ACTIVE',
    },
    {
      label: 'Response Rate',
      value: `${responseRate}%`,
      subtext: `${respondedCount} of ${totalApplied} replied`,
    },
    {
      label: 'Needs Follow-Up',
      value: followUpCount,
      subtext: `No reply in >${followUpThresholdDays}d`,
      filterValue: 'NEEDS_FOLLOW_UP',
      isActive: activeStatusFilter === 'NEEDS_FOLLOW_UP',
    },
  ];

  return (
    <section
      aria-label="Application metrics"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {cards.map((card) => {
        const clickable = Boolean(card.filterValue);
        return (
          <button
            key={card.label}
            type="button"
            disabled={!clickable}
            onClick={() =>
              card.filterValue && onSelectStatusFilter(card.filterValue)
            }
            className={`group rounded-lg border bg-white p-4 text-left transition-colors ${
              card.isActive
                ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]/10'
                : 'border-gray-200 hover:border-gray-300'
            } ${!clickable ? 'cursor-default' : 'cursor-pointer'}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6B7280]">
                {card.label}
              </span>
              {card.label === 'Needs Follow-Up' && followUpCount > 0 && (
                <span className="h-2 w-2 rounded-full bg-amber-500" />
              )}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#0A0A0A]">
              {card.value}
            </div>
            <div className="mt-1 text-[11px] text-[#6B7280]">{card.subtext}</div>
          </button>
        );
      })}
    </section>
  );
}
