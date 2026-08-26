"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Meeting } from "@/lib/types";

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    api.listMeetings().then(({ meetings }) =>
      setMeetings([...meetings].sort((a, b) => b.date.localeCompare(a.date))),
    );
  }, []);

  async function createMeeting(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const { meeting } = await api.createMeeting({ title: title.trim(), date });
    window.location.href = `/meetings/${meeting.id}`;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Meetings</h1>
        <p className="mt-1 text-slate-500">
          Keep notes per meeting, then turn them into action items in one click.
        </p>
      </div>

      <form
        onSubmit={createMeeting}
        className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-4"
      >
        <input
          className="min-w-[16rem] flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Meeting title…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          type="date"
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          New meeting
        </button>
      </form>

      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {meetings === null && <p className="p-4 text-slate-400">Loading…</p>}
        {meetings?.length === 0 && (
          <p className="p-8 text-center text-slate-400">No meetings yet.</p>
        )}
        {meetings?.map((m) => (
          <Link
            key={m.id}
            href={`/meetings/${m.id}`}
            className="flex items-center justify-between px-4 py-3 hover:bg-slate-50"
          >
            <span className="font-medium text-slate-900">{m.title}</span>
            <span className="text-sm text-slate-400">{m.date}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
