'use client';

import React from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { SyncResult } from '@/types/application';

interface SyncToastBannerProps {
  isSyncing: boolean;
  syncProgressMessage?: string | null;
  syncResult: SyncResult | null;
  onDismiss: () => void;
}

export function SyncToastBanner({
  isSyncing,
  syncProgressMessage,
  syncResult,
  onDismiss,
}: SyncToastBannerProps) {
  if (!isSyncing && !syncResult) return null;

  return (
    <div className="mb-5 flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs shadow-xs">
      <div className="flex items-center gap-2.5">
        {isSyncing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-zinc-100" />
            <span className="font-medium text-zinc-100">
              {syncProgressMessage ||
                'Scanning Gmail Inbox & Sent folder for job threads and resume attachments…'}
            </span>
          </>
        ) : syncResult ? (
          <>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span className="text-zinc-300">
              <span className="font-medium text-zinc-100">Sync complete:</span>{' '}
              Scanned{' '}
              <span className="font-mono font-medium tabular-nums">
                {syncResult.scannedMessages}
              </span>{' '}
              messages · Found{' '}
              <span className="font-mono font-medium tabular-nums">
                {syncResult.newApplications}
              </span>{' '}
              new application{syncResult.newApplications === 1 ? '' : 's'}
            </span>
          </>
        ) : null}
      </div>

      {!isSyncing && syncResult && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss sync notification"
          className="rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
