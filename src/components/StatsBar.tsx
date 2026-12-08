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
    accentDot?: 'emerald' | 'amber';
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
      accentDot: activePipeline > 0 ? 'emerald' : undefined,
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
      accentDot: followUpCount > 0 ? 'amber' : undefined,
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
            className={`group rounded-lg border bg-white px-4 py-3.5 text-left transition-colors ${
              card.isActive
                ? 'border-[#111111] ring-1 ring-[#111111]/10'
                : 'border-[#E4E4E7] hover:border-zinc-300 hover:bg-[#FAFAFA]/60'
            } ${!clickable ? 'cursor-default' : 'cursor-pointer'}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                {card.label}
              </span>
              {card.accentDot === 'emerald' && (
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              )}
              {card.accentDot === 'amber' && (
                <span className="h-2 w-2 rounded-full bg-amber-500" />
              )}
            </div>
            <div className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums text-[#111111]">
              {card.value}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#52525B]">
              {card.subtext}
            </div>
          </button>
        );
      })}
    </section>
  );
}
