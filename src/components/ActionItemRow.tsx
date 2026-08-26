"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { ActionItem, ActionItemStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

const STATUS_OPTIONS: ActionItemStatus[] = ["open", "in_progress", "done"];

const SOURCE_LABELS: Record<ActionItem["sourceType"], string> = {
  manual: "Manual",
  meeting: "Meeting",
  confluence: "Confluence",
  email: "Email",
  chat: "Chat",
};

export function ActionItemRow({
  item,
  onChange,
  onDelete,
  showAssignee = true,
}: {
  item: ActionItem;
  onChange: (item: ActionItem) => void;
  onDelete: (id: string) => void;
  showAssignee?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [assignee, setAssignee] = useState(item.assignee);

  async function patch(fields: Partial<ActionItem>) {
    setBusy(true);
    try {
      const { item: updated } = await api.updateActionItem(item.id, fields);
      onChange(updated);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-b border-slate-100 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-900">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 truncate text-sm text-slate-500">{item.description}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>{SOURCE_LABELS[item.sourceType]}</span>
          {item.sourceUrl && (
            <a
              href={item.sourceUrl.startsWith("http") ? item.sourceUrl : undefined}
              target="_blank"
              rel="noreferrer"
              className="max-w-[16rem] truncate text-brand-600 hover:underline"
            >
              {item.sourceUrl}
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {showAssignee && (
          <input
            className="w-32 rounded border border-slate-200 px-2 py-1 text-sm"
            value={assignee}
            placeholder="Unassigned"
            onChange={(e) => setAssignee(e.target.value)}
            onBlur={() => {
              if (assignee !== item.assignee) patch({ assignee });
            }}
          />
        )}
        <input
          type="date"
          className="rounded border border-slate-200 px-2 py-1 text-sm text-slate-600"
          value={item.dueDate ?? ""}
          onChange={(e) => patch({ dueDate: e.target.value || null })}
        />
        <select
          className="rounded border border-slate-200 px-2 py-1 text-sm"
          value={item.status}
          disabled={busy}
          onChange={(e) => patch({ status: e.target.value as ActionItemStatus })}
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        <StatusBadge status={item.status} />
        <button
          className="text-xs font-medium text-red-500 hover:text-red-700"
          onClick={() => onDelete(item.id)}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
