"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { ActionItem } from "@/lib/types";

export function QuickAddActionItem({
  onCreated,
  meetingId,
  defaultAssignee,
}: {
  onCreated: (item: ActionItem) => void;
  meetingId?: string;
  defaultAssignee?: string;
}) {
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState(defaultAssignee ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const { item } = await api.createActionItem({
        title: title.trim(),
        assignee: assignee.trim(),
        meetingId: meetingId ?? null,
        sourceType: meetingId ? "meeting" : "manual",
      });
      onCreated(item);
      setTitle("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <input
        className="min-w-[16rem] flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
        placeholder="New action item…"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <input
        className="w-40 rounded border border-slate-300 px-3 py-2 text-sm"
        placeholder="Assignee"
        value={assignee}
        onChange={(e) => setAssignee(e.target.value)}
      />
      <button
        type="submit"
        disabled={busy || !title.trim()}
        className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        Add
      </button>
    </form>
  );
}
