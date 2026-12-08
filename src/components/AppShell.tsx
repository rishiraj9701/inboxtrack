'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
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
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncProgressMessage, setSyncProgressMessage] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);

  useEffect(() => {
    applicationClient.getSettings().then((s) => {
      setSettings(s);
      setSettingsLoaded(true);
    });

    const handleSettingsUpdated = () => {
      applicationClient.getSettings().then((s) => {
        setSettings(s);
        setSettingsLoaded(true);
      });
    };
    window.addEventListener('inboxtrack:updated', handleSettingsUpdated);
    return () =>
      window.removeEventListener('inboxtrack:updated', handleSettingsUpdated);
  }, []);

  const handleLogout = async () => {
    await applicationClient.logout();
    window.location.href = '/';
  };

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
        onLogout={handleLogout}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {settingsLoaded && !settings.gmailConnected && !demoBannerDismissed && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs text-zinc-700 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-zinc-400" />
              <span>
                <span className="font-medium text-[#111111]">
                  Previewing sample job pipeline
                </span>{' '}
                · Connect your Gmail to sync your real applications.
              </span>
              <a
                href="/api/auth/google"
                className="font-medium text-[#111111] underline underline-offset-2 hover:text-zinc-600"
              >
                Connect Gmail →
              </a>
            </div>
            <button
              type="button"
              onClick={() => setDemoBannerDismissed(true)}
              aria-label="Dismiss demo notice"
              className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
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
