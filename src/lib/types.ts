export type ActionItemStatus = "open" | "in_progress" | "done";

export type SourceType = "manual" | "meeting" | "confluence" | "email" | "chat";

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  /** Free-form assignee name. Empty string renders as "Unassigned" and gets its own tab. */
  assignee: string;
  status: ActionItemStatus;
  /** ISO date string (yyyy-mm-dd), optional. */
  dueDate: string | null;
  meetingId: string | null;
  sourceType: SourceType;
  /** Confluence page URL, or a free-text reference (e.g. "Email: Q3 budget thread"). */
  sourceUrl: string | null;
  /** The original line/snippet this item was extracted from, kept for traceability. */
  sourceExcerpt: string | null;
  /** Confluence page id this item should be synced back to, if any. */
  confluencePageId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  attendees: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DataStore {
  meetings: Meeting[];
  actionItems: ActionItem[];
}

export interface ExtractedCandidate {
  /** Stable-ish key for the review UI (index-based). */
  key: string;
  title: string;
  assigneeGuess: string;
  dueDateGuess: string | null;
  excerpt: string;
}
