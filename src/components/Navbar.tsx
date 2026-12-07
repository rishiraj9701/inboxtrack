'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Inbox, RefreshCw, Settings, CheckCircle2 } from 'lucide-react';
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
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Mark */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[#0A0A0A] transition-opacity hover:opacity-80"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0A0A0A] text-white">
              <Inbox className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-[-0.02em]">
              InboxTrack
            </span>
          </Link>

          {/* Gmail Connection Badge */}
          <div className="hidden items-center gap-2 rounded-full border border-gray-200 bg-[#FAFAFA] px-2.5 py-1 text-xs text-gray-600 sm:flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                gmailConnected ? 'bg-emerald-500' : 'bg-gray-400'
              }`}
            />
            <span className="font-medium text-gray-800">
              {gmailConnected ? 'Gmail Connected' : 'Disconnected'}
            </span>
            {gmailConnected && (
              <span className="hidden text-gray-400 md:inline">
                · {connectedEmail}
              </span>
            )}
          </div>
        </div>

        {/* Right: Sync Status, Sync CTA, Settings */}
        <div className="flex items-center gap-2.5">
          {lastSyncedAt && (
            <span className="hidden items-center gap-1.5 font-mono text-xs tabular-nums text-gray-500 lg:flex">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Synced {formatRelativeTime(lastSyncedAt)}
            </span>
          )}

          {!gmailConnected ? (
            <a
              href="/api/auth/google"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0A0A0A] px-3 text-xs font-medium text-white transition-colors hover:bg-[#262626]"
            >
              <span>Connect Gmail</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onSyncInbox}
              disabled={isSyncing}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0A0A0A] px-3 text-xs font-medium text-white transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>{isSyncing ? 'Syncing…' : 'Sync Inbox'}</span>
            </button>
          )}

          <Link
            href={isSettings ? '/' : '/settings'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
              isSettings
                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-[#F4F4F5]'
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
