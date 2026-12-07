'use client';

import React, { useEffect, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { SyncToastBanner } from '@/components/SyncToastBanner';
import { applicationClient } from '@/services/application-client';
import { ParserSettings, SyncResult } from '@/types/application';
import { DEFAULT_PARSER_SETTINGS } from '@/lib/mock-data';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ParserSettings>({
    ...DEFAULT_PARSER_SETTINGS,
    gmailConnected: false,
    connectedEmail: '',
    lastSyncedAt: null,
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);

  useEffect(() => {
    applicationClient.getSettings().then(setSettings);

    const handleSettingsUpdated = () => {
      applicationClient.getSettings().then(setSettings);
    };
    window.addEventListener('inboxtrack:updated', handleSettingsUpdated);
    return () =>
      window.removeEventListener('inboxtrack:updated', handleSettingsUpdated);
  }, []);

  const [syncError, setSyncError] = useState<string | null>(null);

  const handleSyncInbox = async () => {
    setIsSyncing(true);
    setSyncResult(null);
    setSyncError(null);
    try {
      const { result, settings: nextSettings } =
        await applicationClient.syncInbox();
      setSettings(nextSettings);
      setSyncResult(result);
      window.dispatchEvent(new CustomEvent('inboxtrack:updated'));
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to sync Gmail inbox'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A]">
      <Navbar
        gmailConnected={settings.gmailConnected}
        connectedEmail={settings.connectedEmail}
        lastSyncedAt={settings.lastSyncedAt}
        isSyncing={isSyncing}
        onSyncInbox={handleSyncInbox}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {syncError && (
          <div className="mb-5 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="ml-4 font-medium underline"
            >
              Dismiss
            </button>
          </div>
        )}
        <SyncToastBanner
          isSyncing={isSyncing}
          syncResult={syncResult}
          onDismiss={() => setSyncResult(null)}
        />
        {children}
      </main>
    </div>
  );
}
