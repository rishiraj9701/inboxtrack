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

  const loadData = async () => {
    try {
      const [apps, prefs] = await Promise.all([
        applicationClient.list(),
        applicationClient.getSettings(),
      ]);
      setApplications(Array.isArray(apps) ? apps : []);
      setSettings(prefs);
      return prefs;
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      return undefined;
    } finally {
      setIsLoading(false);
    }
  };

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
    loadData().then((prefs) => {
      maybeAutoSync(prefs);
    });

    const handleUpdated = () => {
      loadData();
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
    const updated = await applicationClient.updateStatus(id, status);
    if (updated) {
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? updated : app))
      );
    }
  };

  const handleUpdateNotes = async (id: string, notes: string) => {
    const updated = await applicationClient.updateNotes(id, notes);
    if (updated) {
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? updated : app))
      );
    }
  };

  const handleDelete = async (id: string) => {
    await applicationClient.remove(id);
    setApplications((prev) => prev.filter((app) => app.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
    }
  };

  const handleCreate = async (input: CreateApplicationInput) => {
    const created = await applicationClient.create(input);
    setApplications((prev) => [created, ...prev]);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#111111]">
          Applications
        </h1>
        <p className="mt-0.5 text-xs text-[#52525B]">
          Unified pipeline from your Gmail inbox, sent cold emails, and job portals.
        </p>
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
        application={selectedApplication}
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
