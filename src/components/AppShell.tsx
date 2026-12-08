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
  const [syncProgressMessage, setSyncProgressMessage] = useState<string | null>(null);

  const handleSyncInbox = async () => {
    setIsSyncing(true);
    setSyncResult(null);
    setSyncError(null);
    setSyncProgressMessage(null);

    let totalScanned = 0;
    let totalAdded = 0;
    let totalUpdated = 0;
    let lastSyncedAt = new Date().toISOString();

    try {
      let hasMore = true;
      while (hasMore) {
        const { result, applications, settings: nextSettings } =
          await applicationClient.syncInbox();

        if (!result) break;

        totalScanned += result.scannedMessages ?? 0;
        totalAdded += result.newApplications ?? 0;
        totalUpdated += result.updatedStatuses ?? 0;
        lastSyncedAt = result.syncedAt || lastSyncedAt;
        setSettings({
          ...nextSettings,
          lastSyncedAt,
        });
        window.dispatchEvent(new CustomEvent('inboxtrack:updated'));

        hasMore = Boolean(result.hasMore);
        if (hasMore) {
          setSyncProgressMessage(
            `Syncing full Gmail history... ${applications?.length ?? totalAdded} applications saved so far`
          );
        }
      }

      setSyncResult({
        scannedMessages: totalScanned,
        newApplications: totalAdded,
        updatedStatuses: totalUpdated,
        syncedAt: lastSyncedAt,
        hasMore: false,
      });
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to sync Gmail inbox'
      );
    } finally {
      setIsSyncing(false);
      setSyncProgressMessage(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F4F5] text-[#111111]">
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
          syncProgressMessage={syncProgressMessage}
          syncResult={syncResult}
          onDismiss={() => setSyncResult(null)}
        />
        {children}
      </main>
    </div>
  );
}
