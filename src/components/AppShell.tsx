'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  const isSyncingRef = useRef(false);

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
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncing(true);
    setSyncResult(null);
    setSyncError(null);
    setSyncProgressMessage(null);

    let totalScanned = 0;
    let totalAdded = 0;
    let totalUpdated = 0;
    let lastSyncedAt = new Date().toISOString();
    let hasCompletedPass = false;

    try {
      let hasMore = true;
      while (hasMore) {
        const { result, applications, settings: nextSettings, skipped } =
          await applicationClient.syncInbox();

        if (!result || skipped) {
          if (nextSettings?.lastSyncedAt) {
            setSettings((prev) => ({
              ...prev,
              ...nextSettings,
            }));
          }
          break;
        }

        hasCompletedPass = true;
        totalScanned += result.scannedMessages ?? 0;
        totalAdded += result.newApplications ?? 0;
        totalUpdated += result.updatedStatuses ?? 0;
        lastSyncedAt = result.syncedAt || nextSettings.lastSyncedAt || lastSyncedAt;
        setSettings((prev) => ({
          ...prev,
          ...nextSettings,
          lastSyncedAt,
        }));
        window.dispatchEvent(new CustomEvent('inboxtrack:updated'));

        hasMore = Boolean(result.hasMore);
        if (hasMore) {
          setSyncProgressMessage(
            `Syncing full Gmail history... ${applications?.length ?? totalAdded} applications saved so far`
          );
        }
      }

      if (hasCompletedPass) {
        setSyncResult({
          scannedMessages: totalScanned,
          newApplications: totalAdded,
          updatedStatuses: totalUpdated,
          syncedAt: lastSyncedAt,
          hasMore: false,
        });
      }
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to sync Gmail inbox'
      );
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
      setSyncProgressMessage(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5]">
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
          <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-300 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-zinc-500" />
              <span>
                <span className="font-medium text-zinc-100">
                  Previewing sample job pipeline
                </span>{' '}
                · Connect your Gmail to sync your real applications.
              </span>
              <a
                href="/api/auth/google"
                className="font-medium text-zinc-100 underline underline-offset-2 hover:text-zinc-300"
              >
                Connect Gmail →
              </a>
            </div>
            <button
              type="button"
              onClick={() => setDemoBannerDismissed(true)}
              aria-label="Dismiss demo notice"
              className="rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {syncError && (
          <div className="mb-5 flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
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
