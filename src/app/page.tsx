'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ApplicationFilters,
  ApplicationStatus,
  CreateApplicationInput,
  JobApplication,
  ParserSettings,
  SortField,
} from '@/types/application';
import { applicationClient } from '@/services/application-client';
import { DEFAULT_PARSER_SETTINGS } from '@/lib/mock-data';
import { DEMO_PROFILE_EMAIL, getDemoApplications } from '@/lib/demoData';
import { needsFollowUp } from '@/lib/utils';
import { StatsBar } from '@/components/StatsBar';
import { FilterBar } from '@/components/FilterBar';
import { ApplicationsTable } from '@/components/ApplicationsTable';
import { KanbanBoard } from '@/components/KanbanBoard';
import { ApplicationDrawer } from '@/components/ApplicationDrawer';
import { AddApplicationModal } from '@/components/AddApplicationModal';

export default function DashboardPage() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [settings, setSettings] = useState<ParserSettings>(DEFAULT_PARSER_SETTINGS);
  const [isDemo, setIsDemo] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [filters, setFilters] = useState<ApplicationFilters>({
    search: '',
    platform: 'ALL',
    status: 'ALL',
    sortField: 'lastUpdatedAt',
    sortDirection: 'desc',
  });

  const isAutoSyncingRef = useRef(false);

  const maybeAutoSync = async (prefs?: ParserSettings) => {
    if (typeof window === 'undefined') return;
    if (window.localStorage.getItem('inboxtrack_auto_sync_enabled') === 'false') {
      return;
    }
    if (isAutoSyncingRef.current) return;

    const currentSettings = prefs ?? (await applicationClient.getSettings());
    if (!currentSettings.gmailConnected) return;

    const fifteenMinutesMs = 15 * 60 * 1000;
    const isStale =
      !currentSettings.lastSyncedAt ||
      Date.now() - new Date(currentSettings.lastSyncedAt).getTime() >
        fifteenMinutesMs;

    if (!isStale) return;

    isAutoSyncingRef.current = true;
    try {
      const res = await applicationClient.syncInbox();
      if (res.applications) {
        setApplications(res.applications);
      }
      if (res.settings) {
        setSettings(res.settings);
      }
      window.dispatchEvent(new CustomEvent('inboxtrack:updated'));
    } catch {
      // Silent background sync failure should not disrupt UI
    } finally {
      isAutoSyncingRef.current = false;
    }
  };

  useEffect(() => {
    let active = true;

    const fetchDashboardData = async () => {
      try {
        const [session, prefs] = await Promise.all([
          applicationClient.listSession(),
          applicationClient.getSettings(),
        ]);
        if (!active) return undefined;
        setIsDemo(session.isDemo);
        setApplications(
          session.isDemo
            ? getDemoApplications()
            : Array.isArray(session.applications)
              ? session.applications
              : []
        );
        setSettings(prefs);
        return prefs;
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
        return undefined;
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchDashboardData().then((prefs) => {
      if (active) maybeAutoSync(prefs);
    });

    const handleUpdated = () => {
      fetchDashboardData();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        maybeAutoSync();
      }
    };

    window.addEventListener('inboxtrack:updated', handleUpdated);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = window.setInterval(() => {
      maybeAutoSync();
    }, 30 * 60 * 1000);

    return () => {
      active = false;
      window.removeEventListener('inboxtrack:updated', handleUpdated);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  const selectedApplication = useMemo(
    () => applications.find((a) => a.id === selectedId) || null,
    [applications, selectedId]
  );

  const platformCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const app of applications) {
      counts[app.platform] = (counts[app.platform] ?? 0) + 1;
    }
    return counts;
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    const filtered = applications.filter((app) => {
      if (filters.platform !== 'ALL' && app.platform !== filters.platform) {
        return false;
      }

      if (filters.status === 'ACTIVE') {
        if (!['ASSESSMENT', 'INTERVIEW', 'OFFER'].includes(app.status)) {
          return false;
        }
      } else if (filters.status === 'NEEDS_FOLLOW_UP') {
        if (!needsFollowUp(app, settings.followUpThresholdDays)) {
          return false;
        }
      } else if (filters.status !== 'ALL' && app.status !== filters.status) {
        return false;
      }

      if (query) {
        const haystack = `${app.company} ${app.role} ${app.notes} ${app.location || ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const dir = filters.sortDirection === 'asc' ? 1 : -1;
      if (filters.sortField === 'company') {
        return a.company.localeCompare(b.company) * dir;
      }
      if (filters.sortField === 'status') {
        return a.status.localeCompare(b.status) * dir;
      }
      const aTime = new Date(a[filters.sortField]).getTime();
      const bTime = new Date(b[filters.sortField]).getTime();
      return (aTime - bTime) * dir;
    });
  }, [applications, filters, settings.followUpThresholdDays]);

  const handleSort = (field: SortField) => {
    setFilters((prev) => ({
      ...prev,
      sortField: field,
      sortDirection:
        prev.sortField === field && prev.sortDirection === 'desc'
          ? 'asc'
          : 'desc',
    }));
  };

  const handleUpdateStatus = async (id: string, status: ApplicationStatus) => {
    if (isDemo) {
      const nowIso = new Date().toISOString();
      setApplications((prev) =>
        prev.map((app) =>
          app.id === id ? { ...app, status, lastUpdatedAt: nowIso } : app
        )
      );
      return;
    }
    const updated = await applicationClient.updateStatus(id, status);
    if (updated) {
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? updated : app))
      );
    }
  };

  const handleUpdateNotes = async (id: string, notes: string) => {
    if (isDemo) {
      const nowIso = new Date().toISOString();
      setApplications((prev) =>
        prev.map((app) =>
          app.id === id ? { ...app, notes, lastUpdatedAt: nowIso } : app
        )
      );
      return;
    }
    const updated = await applicationClient.updateNotes(id, notes);
    if (updated) {
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? updated : app))
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (isDemo) {
      setApplications((prev) => prev.filter((app) => app.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
      return;
    }
    await applicationClient.remove(id);
    setApplications((prev) => prev.filter((app) => app.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
    }
  };

  const handleCreate = async (input: CreateApplicationInput) => {
    if (isDemo) {
      const nowIso = new Date().toISOString();
      const demoCreated: JobApplication = {
        id: `demo-${Date.now()}`,
        company: input.company.trim(),
        role: input.role.trim(),
        platform: input.platform,
        status: input.status,
        appliedAt: input.appliedAt || nowIso,
        lastUpdatedAt: nowIso,
        location: input.location?.trim() || undefined,
        compensation: input.compensation?.trim() || undefined,
        contactEmail: input.contactEmail?.trim() || undefined,
        contactName: input.contactName?.trim() || undefined,
        notes: input.notes?.trim() || '',
        isManual: true,
        timeline: [],
      };
      setApplications((prev) => [demoCreated, ...prev]);
      return;
    }
    const created = await applicationClient.create(input);
    setApplications((prev) => [created, ...prev]);
  };

  return (
    <div className="space-y-5">
      {/* Editorial Header Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200/90 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md bg-[#111111] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>Pipeline Overview · Live</span>
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#111111]">
            Applications
          </h1>
          <p className="mt-0.5 text-xs text-[#52525B]">
            Unified pipeline from your Gmail inbox, sent cold emails, and job portals.
          </p>
        </div>
        <div className="hidden text-right sm:block">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
            Showing
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#111111]">
            {filteredApplications.length} of {applications.length} roles
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <StatsBar
        applications={applications}
        followUpThresholdDays={settings.followUpThresholdDays}
        activeStatusFilter={filters.status}
        onSelectStatusFilter={(status) =>
          setFilters((prev) => ({ ...prev, status }))
        }
      />

      {/* Filter & View Controls */}
      <FilterBar
        filters={filters}
        platformCounts={platformCounts}
        totalCount={applications.length}
        viewMode={viewMode}
        onChangeFilters={(patch) =>
          setFilters((prev) => ({ ...prev, ...patch }))
        }
        onChangeViewMode={setViewMode}
        onOpenAddModal={() => setIsAddModalOpen(true)}
      />

      {/* Main Content */}
      {isLoading ? (
        <div className="rounded-lg border border-gray-200 bg-white p-12 text-center text-xs text-[#6B7280]">
          Loading applications…
        </div>
      ) : viewMode === 'table' ? (
        <ApplicationsTable
          applications={filteredApplications}
          connectedEmail={isDemo ? DEMO_PROFILE_EMAIL : settings.connectedEmail}
          followUpThresholdDays={settings.followUpThresholdDays}
          sortField={filters.sortField}
          sortDirection={filters.sortDirection}
          onSort={handleSort}
          onSelectApplication={(app) => setSelectedId(app.id)}
          onUpdateStatus={handleUpdateStatus}
        />
      ) : (
        <KanbanBoard
          applications={filteredApplications}
          followUpThresholdDays={settings.followUpThresholdDays}
          onSelectApplication={(app) => setSelectedId(app.id)}
          onUpdateStatus={handleUpdateStatus}
        />
      )}

      {/* Slide-Over Detail Drawer */}
      <ApplicationDrawer
        key={selectedApplication?.id ?? 'closed'}
        application={selectedApplication}
        connectedEmail={isDemo ? DEMO_PROFILE_EMAIL : settings.connectedEmail}
        onClose={() => setSelectedId(null)}
        onUpdateStatus={handleUpdateStatus}
        onUpdateNotes={handleUpdateNotes}
        onDelete={handleDelete}
      />

      {/* Manual Entry Modal */}
      <AddApplicationModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreate={handleCreate}
      />
    </div>
  );
}
