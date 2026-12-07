export type ApplicationStatus =
  | 'APPLIED'
  | 'ASSESSMENT'
  | 'INTERVIEW'
  | 'OFFER'
  | 'REJECTED'
  | 'GHOSTED';

export type ApplicationPlatform =
  | 'LINKEDIN'
  | 'INTERNSHALA'
  | 'FOUNDIT'
  | 'WELLFOUND'
  | 'UNSTOP'
  | 'COMPANY_PORTAL'
  | 'COLD_EMAIL'
  | 'MANUAL';

export type EmailDirection = 'INBOUND' | 'OUTBOUND';

export interface EmailThreadEvent {
  id: string;
  gmailMessageId: string;
  direction: EmailDirection;
  subject: string;
  sender: string;
  recipient: string;
  snippet: string;
  receivedAt: string; // ISO 8601
  hasAttachment?: boolean;
  attachmentName?: string;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  platform: ApplicationPlatform;
  status: ApplicationStatus;
  appliedAt: string; // ISO 8601
  lastUpdatedAt: string; // ISO 8601
  location?: string;
  compensation?: string;
  contactEmail?: string;
  contactName?: string;
  gmailThreadId?: string;
  gmailSubject?: string;
  notes: string;
  isManual: boolean;
  timeline: EmailThreadEvent[];
}

export interface ParserSettings {
  gmailConnected: boolean;
  connectedEmail: string;
  lookbackDays: number;
  autoScanSentFolder: boolean;
  resumeKeywords: string[];
  ignoredDomains: string[];
  followUpThresholdDays: number;
  lastSyncedAt: string | null;
}

export interface SyncResult {
  scannedMessages: number;
  newApplications: number;
  updatedStatuses: number;
  syncedAt: string;
  hasMore?: boolean;
}

export type SortField = 'appliedAt' | 'lastUpdatedAt' | 'company' | 'status';
export type SortDirection = 'asc' | 'desc';

export interface ApplicationFilters {
  search: string;
  platform: ApplicationPlatform | 'ALL';
  status: ApplicationStatus | 'ALL' | 'ACTIVE' | 'NEEDS_FOLLOW_UP';
  sortField: SortField;
  sortDirection: SortDirection;
}

export interface CreateApplicationInput {
  company: string;
  role: string;
  platform: ApplicationPlatform;
  status: ApplicationStatus;
  appliedAt: string;
  location?: string;
  compensation?: string;
  contactEmail?: string;
  contactName?: string;
  notes?: string;
}
