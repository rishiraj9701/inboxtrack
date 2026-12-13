'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Inbox, LogOut, RefreshCw, Settings } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';

interface NavbarProps {
  gmailConnected: boolean;
  connectedEmail: string;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  onSyncInbox: () => void;
  onLogout: () => void;
}

export function Navbar({
  gmailConnected,
  connectedEmail,
  lastSyncedAt,
  isSyncing,
  onSyncInbox,
  onLogout,
}: NavbarProps) {
  const pathname = usePathname();
  const isSettings = pathname === '/settings';

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-zinc-800 bg-[#09090B]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Mark + Divider + Account / Demo Badge */}
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-zinc-100 transition-opacity hover:opacity-80"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-100 text-zinc-950">
              <Inbox className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              InboxTrack
            </span>
          </Link>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-zinc-800 sm:block"
          />

          <div className="hidden min-w-0 items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-zinc-300 sm:flex">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                gmailConnected ? 'bg-emerald-500' : 'bg-zinc-400'
              }`}
            />
            <span className="truncate">
              {gmailConnected
                ? connectedEmail
                : 'Demo Workspace · Sample Data'}
            </span>
          </div>
        </div>

        {/* Right: Sync Status + Sync / Connect Gmail + Settings + Sign Out */}
        <div className="flex shrink-0 items-center gap-2.5">
          {gmailConnected && lastSyncedAt && (
            <span className="hidden text-xs tabular-nums text-zinc-400 md:inline">
              Synced {formatRelativeTime(lastSyncedAt)}
            </span>
          )}

          {!gmailConnected ? (
            <a
              href="/api/auth/google"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              <span>Connect Gmail</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onSyncInbox}
              disabled={isSyncing}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>{isSyncing ? 'Syncing…' : 'Sync Inbox'}</span>
            </button>
          )}

          <Link
            href={isSettings ? '/' : '/settings'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              isSettings
                ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isSettings ? 'Dashboard' : 'Settings'}
            </span>
          </Link>

          {gmailConnected && (
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
