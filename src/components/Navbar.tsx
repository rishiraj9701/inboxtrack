'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Inbox, RefreshCw, Settings } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';

interface NavbarProps {
  gmailConnected: boolean;
  connectedEmail: string;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  onSyncInbox: () => void;
}

export function Navbar({
  gmailConnected,
  connectedEmail,
  lastSyncedAt,
  isSyncing,
  onSyncInbox,
}: NavbarProps) {
  const pathname = usePathname();
  const isSettings = pathname === '/settings';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Mark + Live Connection Pill */}
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-[#111111] transition-opacity hover:opacity-80"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111111] text-white">
              <Inbox className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              InboxTrack
            </span>
          </Link>

          <div className="hidden min-w-0 items-center gap-2 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1 text-xs text-[#52525B] sm:flex">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                gmailConnected ? 'bg-emerald-500' : 'bg-zinc-400'
              }`}
            />
            <span className="truncate font-medium text-[#111111]">
              {gmailConnected
                ? `Connected · ${connectedEmail}`
                : 'Not Connected'}
            </span>
            {gmailConnected && lastSyncedAt && (
              <span className="hidden shrink-0 border-l border-[#E4E4E7] pl-2 font-mono text-[11px] tabular-nums text-[#52525B] lg:inline">
                Synced {formatRelativeTime(lastSyncedAt)}
              </span>
            )}
          </div>
        </div>

        {/* Right: Primary Sync CTA + Settings */}
        <div className="flex shrink-0 items-center gap-2">
          {!gmailConnected ? (
            <a
              href="/api/auth/google"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#262626]"
            >
              <span>Connect Gmail</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onSyncInbox}
              disabled={isSyncing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>{isSyncing ? 'Syncing…' : 'Sync Inbox'}</span>
            </button>
          )}

          <Link
            href={isSettings ? '/' : '/settings'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              isSettings
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-[#E4E4E7] bg-white text-[#111111] hover:bg-[#F4F4F5]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isSettings ? 'Dashboard' : 'Settings'}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
