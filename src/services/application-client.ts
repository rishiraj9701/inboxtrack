import {
  ApplicationStatus,
  CreateApplicationInput,
  JobApplication,
  ParserSettings,
  SyncResult,
} from '@/types/application';

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Request failed');
  }
  return data as T;
}

export interface ApplicationsSessionResponse {
  isDemo: boolean;
  user: { email: string; lastSyncedAt: string | null } | null;
  applications: JobApplication[];
}

export const applicationClient = {
  async listSession(): Promise<ApplicationsSessionResponse> {
    const res = await fetch('/api/applications', { cache: 'no-store' });
    return handleJson<ApplicationsSessionResponse>(res);
  },

  async list(): Promise<JobApplication[]> {
    const data = await this.listSession();
    return data.applications;
  },

  async logout(): Promise<void> {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    await handleJson<{ ok: boolean }>(res);
  },

  async create(input: CreateApplicationInput): Promise<JobApplication> {
    const res = await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return handleJson<JobApplication>(res);
  },

  async updateStatus(
    id: string,
    status: ApplicationStatus
  ): Promise<JobApplication | null> {
    const res = await fetch(`/api/applications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return handleJson<JobApplication>(res);
  },

  async updateNotes(id: string, notes: string): Promise<JobApplication | null> {
    const res = await fetch(`/api/applications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    });
    return handleJson<JobApplication>(res);
  },

  async remove(id: string): Promise<void> {
    const res = await fetch(`/api/applications/${id}`, {
      method: 'DELETE',
    });
    await handleJson<{ ok: boolean }>(res);
  },

  async getSettings(): Promise<ParserSettings> {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    return handleJson<ParserSettings>(res);
  },

  async updateSettings(
    patch: Partial<ParserSettings>
  ): Promise<ParserSettings> {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return handleJson<ParserSettings>(res);
  },

  async syncInbox(): Promise<{
    result?: SyncResult;
    skipped?: boolean;
    message?: string;
    applications?: JobApplication[];
    settings: ParserSettings;
  }> {
    const res = await fetch('/api/sync', { method: 'POST' });
    const data = await handleJson<{
      result?: SyncResult;
      skipped?: boolean;
      message?: string;
      applications?: JobApplication[];
    }>(res);
    const settings = await this.getSettings();
    return { ...data, settings };
  },

  async resetBackfill(): Promise<void> {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'resetBackfill' }),
    });
    await handleJson<{ ok: boolean }>(res);
  },

  async resetDemoData(): Promise<{
    applications: JobApplication[];
    settings: ParserSettings;
  }> {
    const [applications, settings] = await Promise.all([
      this.list(),
      this.getSettings(),
    ]);
    return { applications, settings };
  },
};
