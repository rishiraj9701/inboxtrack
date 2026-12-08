'use client';

import React from 'react';
import { Activity, Briefcase, Clock, CornerUpLeft } from 'lucide-react';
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
  const assessmentCount = applications.filter(
    (a) => a.status === 'ASSESSMENT'
  ).length;
  const interviewCount = applications.filter(
    (a) => a.status === 'INTERVIEW'
  ).length;
  const offerCount = applications.filter((a) => a.status === 'OFFER').length;
  const activePipeline = assessmentCount + interviewCount + offerCount;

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
    icon: React.ReactNode;
    accentDot?: 'emerald' | 'amber';
    filterValue?: ApplicationFilters['status'];
    isActive?: boolean;
    visual: React.ReactNode;
  }> = [
    {
      label: 'Total Applied',
      value: totalApplied,
      subtext: 'All tracked roles',
      icon: <Briefcase className="h-3.5 w-3.5 text-zinc-700" />,
      filterValue: 'ALL',
      isActive: activeStatusFilter === 'ALL',
      visual: (
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-zinc-100">
          <div className="h-full w-full rounded-full bg-zinc-900/80" />
        </div>
      ),
    },
    {
      label: 'Active Pipeline',
      value: activePipeline,
      subtext: `${assessmentCount} Assess · ${interviewCount} Int · ${offerCount} Offer`,
      icon: <Activity className="h-3.5 w-3.5 text-zinc-700" />,
      accentDot: activePipeline > 0 ? 'emerald' : undefined,
      filterValue: 'ACTIVE',
      isActive: activeStatusFilter === 'ACTIVE',
      visual: (
        <div className="mt-3 flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-zinc-100 p-0.5">
          <div
            className="h-full rounded-full bg-zinc-400 transition-all"
            style={{
              width:
                activePipeline > 0
                  ? `${Math.max(8, (assessmentCount / activePipeline) * 100)}%`
                  : '0%',
            }}
          />
          <div
            className="h-full rounded-full bg-zinc-700 transition-all"
            style={{
              width:
                activePipeline > 0
                  ? `${Math.max(8, (interviewCount / activePipeline) * 100)}%`
                  : '0%',
            }}
          />
          <div
            className="h-full rounded-full bg-[#111111] transition-all"
            style={{
              width:
                activePipeline > 0
                  ? `${Math.max(8, (offerCount / activePipeline) * 100)}%`
                  : '0%',
            }}
          />
        </div>
      ),
    },
    {
      label: 'Response Rate',
      value: `${responseRate}%`,
      subtext: `${respondedCount} of ${totalApplied} replied`,
      icon: <CornerUpLeft className="h-3.5 w-3.5 text-zinc-700" />,
      visual: (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
          <div
            className="h-full rounded-full bg-[#111111] transition-all duration-300"
            style={{ width: `${responseRate}%` }}
          />
        </div>
      ),
    },
    {
      label: 'Needs Follow-Up',
      value: followUpCount,
      subtext: `No reply in >${followUpThresholdDays}d`,
      icon: <Clock className="h-3.5 w-3.5 text-zinc-700" />,
      accentDot: followUpCount > 0 ? 'amber' : undefined,
      filterValue: 'NEEDS_FOLLOW_UP',
      isActive: activeStatusFilter === 'NEEDS_FOLLOW_UP',
      visual: (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full rounded-full bg-amber-500/85 transition-all duration-300"
            style={{
              width:
                totalApplied > 0
                  ? `${Math.min(100, Math.round((followUpCount / totalApplied) * 100))}%`
                  : '0%',
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <section
      aria-label="Application metrics"
      className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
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
            className={`group rounded-xl border bg-white p-4 text-left shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] transition-all duration-150 ${
              card.isActive
                ? 'border-zinc-300 border-l-[3px] border-l-[#111111]'
                : 'border-zinc-200/90 hover:-translate-y-0.5 hover:border-zinc-400'
            } ${!clickable ? 'cursor-default' : 'cursor-pointer'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                  {card.label}
                </span>
                {card.accentDot === 'emerald' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                )}
                {card.accentDot === 'amber' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                )}
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 transition-colors group-hover:bg-zinc-200/70">
                {card.icon}
              </span>
            </div>

            <div className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-[#111111]">
              {card.value}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#52525B]">
              {card.subtext}
            </div>
            {card.visual}
          </button>
        );
      })}
    </section>
  );
}
