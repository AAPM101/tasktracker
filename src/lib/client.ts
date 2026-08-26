import type { ActionItem, ExtractedCandidate, Meeting } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request to ${url} failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  listActionItems: () => request<{ items: ActionItem[] }>("/api/action-items"),
  createActionItem: (input: Partial<ActionItem> & { title: string }) =>
    request<{ item: ActionItem }>("/api/action-items", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  createActionItems: (items: (Partial<ActionItem> & { title: string })[]) =>
    request<{ items: ActionItem[] }>("/api/action-items", {
      method: "POST",
      body: JSON.stringify({ items }),
    }),
  updateActionItem: (id: string, patch: Partial<ActionItem>) =>
    request<{ item: ActionItem }>(`/api/action-items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteActionItem: (id: string) =>
    request<{ ok: true }>(`/api/action-items/${id}`, { method: "DELETE" }),

  listMeetings: () => request<{ meetings: Meeting[] }>("/api/meetings"),
  createMeeting: (input: Partial<Meeting> & { title: string }) =>
    request<{ meeting: Meeting }>("/api/meetings", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  getMeeting: (id: string) =>
    request<{ meeting: Meeting; actionItems: ActionItem[] }>(`/api/meetings/${id}`),
  updateMeeting: (id: string, patch: Partial<Meeting>) =>
    request<{ meeting: Meeting }>(`/api/meetings/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  extract: (text: string) =>
    request<{ candidates: ExtractedCandidate[]; backend: "llm" | "heuristic" }>(
      "/api/extract",
      { method: "POST", body: JSON.stringify({ text }) },
    ),

  importFromConfluence: (pageUrlOrId: string) =>
    request<{
      page: { id: string; title: string; url: string };
      candidates: ExtractedCandidate[];
      backend: "llm" | "heuristic";
    }>("/api/confluence/import", {
      method: "POST",
      body: JSON.stringify({ pageUrlOrId }),
    }),

  pushToConfluence: (pageUrlOrId: string, actionItemIds: string[]) =>
    request<{ ok: true; url: string; version: number; itemCount: number }>(
      "/api/confluence/push",
      { method: "POST", body: JSON.stringify({ pageUrlOrId, actionItemIds }) },
    ),
};
