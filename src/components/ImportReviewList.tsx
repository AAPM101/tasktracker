"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { ActionItem, ExtractedCandidate, SourceType } from "@/lib/types";

interface ReviewRow extends ExtractedCandidate {
  selected: boolean;
  assignee: string;
  dueDate: string;
  title: string;
}

export function ImportReviewList({
  candidates,
  backend,
  sourceType,
  sourceUrl,
  meetingId,
  confluencePageId,
  onAdded,
}: {
  candidates: ExtractedCandidate[];
  backend: "llm" | "heuristic";
  sourceType: SourceType;
  sourceUrl?: string | null;
  meetingId?: string | null;
  confluencePageId?: string | null;
  onAdded: (items: ActionItem[]) => void;
}) {
  const [rows, setRows] = useState<ReviewRow[]>(
    candidates.map((c) => ({
      ...c,
      selected: true,
      assignee: c.assigneeGuess,
      dueDate: c.dueDateGuess ?? "",
    })),
  );
  const [busy, setBusy] = useState(false);
  const [addedCount, setAddedCount] = useState<number | null>(null);

  function update(key: string, patch: Partial<ReviewRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  async function addSelected() {
    const selected = rows.filter((r) => r.selected && r.title.trim());
    if (selected.length === 0) return;
    setBusy(true);
    try {
      const { items } = await api.createActionItems(
        selected.map((r) => ({
          title: r.title.trim(),
          assignee: r.assignee.trim(),
          dueDate: r.dueDate || null,
          sourceType,
          sourceUrl: sourceUrl ?? null,
          sourceExcerpt: r.excerpt,
          meetingId: meetingId ?? null,
          confluencePageId: confluencePageId ?? null,
        })),
      );
      onAdded(items);
      setAddedCount(items.length);
      setRows((prev) => prev.filter((r) => !selected.some((s) => s.key === r.key)));
    } finally {
      setBusy(false);
    }
  }

  if (candidates.length === 0) {
    return (
      <p className="rounded border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
        No candidate action items found in that text.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-slate-400">
        Extracted with {backend === "llm" ? "Claude" : "the pattern-based heuristic"} — review
        before adding.
      </p>

      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {rows.map((row) => (
          <div key={row.key} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
            <input
              type="checkbox"
              className="mt-2"
              checked={row.selected}
              onChange={(e) => update(row.key, { selected: e.target.checked })}
            />
            <div className="flex-1">
              <input
                className="w-full rounded border border-slate-200 px-2 py-1 text-sm font-medium"
                value={row.title}
                onChange={(e) => update(row.key, { title: e.target.value })}
              />
              <p className="mt-1 truncate text-xs text-slate-400">“{row.excerpt}”</p>
            </div>
            <input
              className="w-32 rounded border border-slate-200 px-2 py-1 text-sm"
              placeholder="Assignee"
              value={row.assignee}
              onChange={(e) => update(row.key, { assignee: e.target.value })}
            />
            <input
              type="date"
              className="rounded border border-slate-200 px-2 py-1 text-sm"
              value={row.dueDate}
              onChange={(e) => update(row.key, { dueDate: e.target.value })}
            />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={addSelected}
          disabled={busy || rows.every((r) => !r.selected)}
          className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          Add {rows.filter((r) => r.selected).length} selected to tracker
        </button>
        {addedCount !== null && (
          <span className="text-sm text-emerald-600">Added {addedCount} item(s).</span>
        )}
      </div>
    </div>
  );
}
