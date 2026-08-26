"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { ActionItem, ActionItemStatus } from "@/lib/types";
import { ActionItemRow } from "@/components/ActionItemRow";
import { QuickAddActionItem } from "@/components/QuickAddActionItem";

const UNASSIGNED = "Unassigned";

type StatusFilter = "all" | ActionItemStatus;

export default function DashboardPage() {
  const [items, setItems] = useState<ActionItem[] | null>(null);
  const [activePerson, setActivePerson] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    api.listActionItems().then(({ items }) => setItems(items));
  }, []);

  const people = useMemo(() => {
    if (!items) return [];
    const set = new Set<string>();
    items.forEach((i) => set.add(i.assignee.trim() || UNASSIGNED));
    return Array.from(set).sort((a, b) => {
      if (a === UNASSIGNED) return 1;
      if (b === UNASSIGNED) return -1;
      return a.localeCompare(b);
    });
  }, [items]);

  const filtered = useMemo(() => {
    if (!items) return [];
    return items
      .filter((i) => (activePerson === "All" ? true : (i.assignee.trim() || UNASSIGNED) === activePerson))
      .filter((i) => (statusFilter === "all" ? true : i.status === statusFilter))
      .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  }, [items, activePerson, statusFilter]);

  function handleChange(updated: ActionItem) {
    setItems((prev) => prev?.map((i) => (i.id === updated.id ? updated : i)) ?? prev);
  }

  async function handleDelete(id: string) {
    await api.deleteActionItem(id);
    setItems((prev) => prev?.filter((i) => i.id !== id) ?? prev);
  }

  function handleCreated(item: ActionItem) {
    setItems((prev) => (prev ? [...prev, item] : [item]));
  }

  if (!items) {
    return <p className="text-slate-500">Loading action items…</p>;
  }

  const tabs = ["All", ...people];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Action Items</h1>
        <p className="mt-1 text-slate-500">
          One board for every action item — filter by person, update status inline, and
          add new items on the fly.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex flex-wrap gap-1">
          {tabs.map((person) => (
            <button
              key={person}
              onClick={() => setActivePerson(person)}
              className={`rounded-t-md px-3 py-1.5 text-sm font-medium transition ${
                activePerson === person
                  ? "bg-white text-brand-700 shadow-sm ring-1 ring-slate-200"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {person}
              <span className="ml-1.5 text-xs text-slate-400">
                (
                {
                  items.filter((i) =>
                    person === "All" ? true : (i.assignee.trim() || UNASSIGNED) === person,
                  ).length
                }
                )
              </span>
            </button>
          ))}
        </div>

        <select
          className="rounded border border-slate-200 px-2 py-1 text-sm"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white px-4">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-slate-400">No action items here yet.</p>
        ) : (
          filtered.map((item) => (
            <ActionItemRow
              key={item.id}
              item={item}
              onChange={handleChange}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4">
        <QuickAddActionItem
          onCreated={handleCreated}
          defaultAssignee={activePerson === "All" || activePerson === UNASSIGNED ? "" : activePerson}
        />
      </div>
    </div>
  );
}
