"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/client";
import type { ActionItem, ExtractedCandidate, Meeting } from "@/lib/types";
import { ActionItemRow } from "@/components/ActionItemRow";
import { QuickAddActionItem } from "@/components/QuickAddActionItem";
import { ImportReviewList } from "@/components/ImportReviewList";

export default function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [items, setItems] = useState<ActionItem[]>([]);
  const [notes, setNotes] = useState("");
  const [attendees, setAttendees] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [extracted, setExtracted] = useState<{
    candidates: ExtractedCandidate[];
    backend: "llm" | "heuristic";
  } | null>(null);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    api.getMeeting(id).then(({ meeting, actionItems }) => {
      setMeeting(meeting);
      setItems(actionItems);
      setNotes(meeting.notes);
      setAttendees(meeting.attendees.join(", "));
    });
  }, [id]);

  async function saveNotes() {
    if (!meeting) return;
    setSaveState("saving");
    await api.updateMeeting(meeting.id, {
      notes,
      attendees: attendees
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
    });
    setSaveState("saved");
    setTimeout(() => setSaveState("idle"), 1500);
  }

  async function runExtraction() {
    if (!notes.trim()) return;
    setExtracting(true);
    try {
      const result = await api.extract(notes);
      setExtracted(result);
    } finally {
      setExtracting(false);
    }
  }

  function handleItemChange(updated: ActionItem) {
    setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  }

  async function handleDelete(itemId: string) {
    await api.deleteActionItem(itemId);
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  if (!meeting) return <p className="text-slate-500">Loading meeting…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{meeting.title}</h1>
        <input
          type="text"
          className="mt-2 w-full max-w-md rounded border border-slate-200 px-3 py-1.5 text-sm"
          placeholder="Attendees (comma-separated)"
          value={attendees}
          onChange={(e) => setAttendees(e.target.value)}
          onBlur={saveNotes}
        />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-medium text-slate-900">Notes</h2>
          <span className="text-xs text-slate-400">
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : ""}
          </span>
        </div>
        <textarea
          className="h-56 w-full resize-y rounded border border-slate-200 p-3 text-sm leading-relaxed"
          placeholder="Take notes during the meeting… mention who owns what and when it's due."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
        />
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={runExtraction}
            disabled={extracting || !notes.trim()}
            className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {extracting ? "Extracting…" : "Extract action items from notes"}
          </button>
        </div>
      </div>

      {extracted && (
        <div className="rounded-lg border border-brand-100 bg-brand-50/40 p-4">
          <h2 className="mb-3 font-medium text-slate-900">Review extracted action items</h2>
          <ImportReviewList
            candidates={extracted.candidates}
            backend={extracted.backend}
            sourceType="meeting"
            sourceUrl={null}
            meetingId={meeting.id}
            onAdded={(added) => {
              setItems((prev) => [...prev, ...added]);
              setExtracted(null);
            }}
          />
        </div>
      )}

      <div>
        <h2 className="mb-2 font-medium text-slate-900">Action items from this meeting</h2>
        <div className="rounded-lg border border-slate-200 bg-white px-4">
          {items.length === 0 ? (
            <p className="py-6 text-center text-slate-400">None yet.</p>
          ) : (
            items.map((item) => (
              <ActionItemRow
                key={item.id}
                item={item}
                onChange={handleItemChange}
                onDelete={handleDelete}
              />
            ))
          )}
        </div>
        <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-4">
          <QuickAddActionItem
            meetingId={meeting.id}
            onCreated={(item) => setItems((prev) => [...prev, item])}
          />
        </div>
      </div>
    </div>
  );
}
