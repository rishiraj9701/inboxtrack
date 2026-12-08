'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import { ParserSettings } from '@/types/application';
import { DEFAULT_PARSER_SETTINGS } from '@/lib/mock-data';
import { applicationClient } from '@/services/application-client';

export default function SettingsPage() {
  const [settings, setSettings] = useState<ParserSettings>(
    DEFAULT_PARSER_SETTINGS
  );
  const [keywordsText, setKeywordsText] = useState('');
  const [domainsText, setDomainsText] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);
  const [resetBanner, setResetBanner] = useState(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);

  useEffect(() => {
    applicationClient.getSettings().then((loaded) => {
      if (typeof window !== 'undefined') {
        const stored = window.localStorage.getItem('inboxtrack_auto_sync_enabled');
        if (stored !== null) {
          setAutoSyncEnabled(stored !== 'false');
        }
      }
      setSettings(loaded);
      setKeywordsText(loaded.resumeKeywords.join(', '));
      setDomainsText(loaded.ignoredDomains.join(', '));
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resumeKeywords = keywordsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const ignoredDomains = domainsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const updated = await applicationClient.updateSettings({
      ...settings,
      resumeKeywords,
      ignoredDomains,
    });
    setSettings(updated);
    setSavedBanner(true);
    window.dispatchEvent(new CustomEvent('inboxtrack:updated'));
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const handleResetDemo = async () => {
    await applicationClient.resetBackfill();
    setResetBanner(true);
    window.dispatchEvent(new CustomEvent('inboxtrack:updated'));
    setTimeout(() => setResetBanner(false), 3000);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="text-lg font-semibold tracking-[-0.02em] text-[#0A0A0A]">
            Parser Rules &amp; Sync Configuration
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Configure how InboxTrack scans your Gmail inbox and sent folder.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-lg border border-gray-200 bg-white p-6"
      >
        {/* Lookback Window */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
              Lookback Window (Days)
            </label>
            <input
              type="number"
              min={7}
              max={365}
              value={settings.lookbackDays}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  lookbackDays: Number(e.target.value) || 30,
                }))
              }
              className="h-9 w-full rounded-md border border-gray-200 px-3 font-mono text-xs tabular-nums text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[#6B7280]">
              How far back to scan Gmail on initial sync.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
              Follow-Up Reminder Threshold (Days)
            </label>
            <input
              type="number"
              min={3}
              max={60}
              value={settings.followUpThresholdDays}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  followUpThresholdDays: Number(e.target.value) || 10,
                }))
              }
              className="h-9 w-full rounded-md border border-gray-200 px-3 font-mono text-xs tabular-nums text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[#6B7280]">
              Flag applications with no reply after this many days.
            </p>
          </div>
        </div>

        {/* Auto-scan Sent folder */}
        <div className="flex items-center justify-between rounded-md border border-gray-200 bg-[#FAFAFA] px-4 py-3">
          <div>
            <div className="text-xs font-medium text-[#0A0A0A]">
              Scan Sent Folder for Cold Emails
            </div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              Detect outbound cold outreach with resume PDFs or keywords attached.
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Scan Sent Folder for Cold Emails"
            checked={settings.autoScanSentFolder}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                autoScanSentFolder: e.target.checked,
              }))
            }
            className="h-4 w-4 accent-[#0A0A0A]"
          />
        </div>

        {/* Auto-Sync Toggle */}
        <div className="flex items-center justify-between rounded-md border border-gray-200 bg-[#FAFAFA] px-4 py-3">
          <div>
            <div className="text-xs font-medium text-[#0A0A0A]">
              Auto-Sync (Every 30 min)
            </div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              Silently sync Gmail on dashboard load, tab focus, and every 30 minutes.
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Auto-Sync (Every 30 min)"
            checked={autoSyncEnabled}
            onChange={(e) => {
              const next = e.target.checked;
              setAutoSyncEnabled(next);
              if (typeof window !== 'undefined') {
                window.localStorage.setItem(
                  'inboxtrack_auto_sync_enabled',
                  String(next)
                );
              }
            }}
            className="h-4 w-4 accent-[#0A0A0A]"
          />
        </div>

        {/* Resume Keywords */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
            Sent-Folder Resume &amp; Outreach Keywords
          </label>
          <input
            type="text"
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            placeholder="resume, cv, portfolio, application for"
            className="h-9 w-full rounded-md border border-gray-200 px-3 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Comma-separated keywords used to identify outbound job applications.
          </p>
        </div>

        {/* Ignored Domains */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
            Ignored Sender Domains
          </label>
          <input
            type="text"
            value={domainsText}
            onChange={(e) => setDomainsText(e.target.value)}
            placeholder="newsletter.linkedin.com, noreply@glassdoor.com"
            className="h-9 w-full rounded-md border border-gray-200 px-3 font-mono text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Comma-separated domains excluded from job application parsing.
          </p>
        </div>

        {/* Save Button */}
        <div className="flex items-center justify-between border-t border-gray-200 pt-4">
          <div className="text-xs text-emerald-700">
            {!settings.gmailConnected ? (
              <span className="text-zinc-500">
                Demo Mode: Sign in with Google to save parser rules.
              </span>
            ) : savedBanner ? (
              <span className="inline-flex items-center gap-1 font-medium">
                <Check className="h-3.5 w-3.5" />
                Settings saved to database
              </span>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={!settings.gmailConnected}
            className="h-8 rounded-md bg-[#0A0A0A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save Configuration
          </button>
        </div>
      </form>

      {/* Reset & Re-scan Full History */}
      <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-5">
        <div>
          <h2 className="text-xs font-semibold text-[#0A0A0A]">
            Reset &amp; Re-scan Full History
          </h2>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Trigger a full historical Gmail pass on your next Sync Inbox click while keeping all existing applications safe.
          </p>
          {resetBanner && (
            <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
              Backfill reset. Click Sync Inbox to re-scan your full Gmail history.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleResetDemo}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-xs font-medium text-[#0A0A0A] transition-colors hover:border-gray-300 hover:bg-[#F4F4F5]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset &amp; Re-scan</span>
        </button>
      </div>
    </div>
  );
}
