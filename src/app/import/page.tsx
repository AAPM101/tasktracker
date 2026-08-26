"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { ActionItem, ExtractedCandidate } from "@/lib/types";
import { ImportReviewList } from "@/components/ImportReviewList";

type PendingImport = {
  candidates: ExtractedCandidate[];
  backend: "llm" | "heuristic";
  sourceType: "confluence" | "email" | "chat";
  sourceUrl: string | null;
  confluencePageId: string | null;
  label: string;
};

export default function ImportPage() {
  const [confluenceUrl, setConfluenceUrl] = useState("");
  const [confluenceError, setConfluenceError] = useState<string | null>(null);
  const [confluenceLoading, setConfluenceLoading] = useState(false);

  const [pasteText, setPasteText] = useState("");
  const [pasteKind, setPasteKind] = useState<"email" | "chat">("email");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pasteLoading, setPasteLoading] = useState(false);

  const [pending, setPending] = useState<PendingImport | null>(null);
  const [addedTotal, setAddedTotal] = useState(0);

  const [pushUrl, setPushUrl] = useState("");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushResult, setPushResult] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);

  async function importFromConfluence(e: React.FormEvent) {
    e.preventDefault();
    if (!confluenceUrl.trim()) return;
    setConfluenceError(null);
    setConfluenceLoading(true);
    try {
      const result = await api.importFromConfluence(confluenceUrl.trim());
      setPending({
        candidates: result.candidates,
        backend: result.backend,
        sourceType: "confluence",
        sourceUrl: result.page.url,
        confluencePageId: result.page.id,
        label: `Confluence: ${result.page.title}`,
      });
    } catch (err) {
      setConfluenceError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setConfluenceLoading(false);
    }
  }

  async function importFromPaste(e: React.FormEvent) {
    e.preventDefault();
    if (!pasteText.trim()) return;
    setPasteError(null);
    setPasteLoading(true);
    try {
      const result = await api.extract(pasteText);
      setPending({
        candidates: result.candidates,
        backend: result.backend,
        sourceType: pasteKind,
        sourceUrl: null,
        confluencePageId: null,
        label: pasteKind === "email" ? "Pasted email thread" : "Pasted chat",
      });
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setPasteLoading(false);
    }
  }

  async function pushToConfluence(e: React.FormEvent) {
    e.preventDefault();
    if (!pushUrl.trim()) return;
    setPushBusy(true);
    setPushError(null);
    setPushResult(null);
    try {
      const result = await api.pushToConfluence(pushUrl.trim(), []);
      setPushResult(
        `Synced ${result.itemCount} action item(s) to the page (version ${result.version}).`,
      );
    } catch (err) {
      setPushError(err instanceof Error ? err.message : "Push failed");
    } finally {
      setPushBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Import</h1>
        <p className="mt-1 text-slate-500">
          Pull action items in from a Confluence page or a pasted email/chat thread, review
          them, and add the ones that matter. Nothing is added automatically.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-medium text-slate-900">From a Confluence page</h2>
        <p className="mt-1 text-sm text-slate-500">
          Paste the page URL (or its numeric id). Requires{" "}
          <code className="rounded bg-slate-100 px-1">CONFLUENCE_BASE_URL</code>,{" "}
          <code className="rounded bg-slate-100 px-1">CONFLUENCE_EMAIL</code>, and{" "}
          <code className="rounded bg-slate-100 px-1">CONFLUENCE_API_TOKEN</code> to be set.
        </p>
        <form onSubmit={importFromConfluence} className="mt-3 flex flex-wrap gap-2">
          <input
            className="min-w-[20rem] flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
            placeholder="https://your-domain.atlassian.net/wiki/spaces/TEAM/pages/123456789/Notes"
            value={confluenceUrl}
            onChange={(e) => setConfluenceUrl(e.target.value)}
          />
          <button
            type="submit"
            disabled={confluenceLoading || !confluenceUrl.trim()}
            className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {confluenceLoading ? "Fetching…" : "Fetch & extract"}
          </button>
        </form>
        {confluenceError && <p className="mt-2 text-sm text-red-600">{confluenceError}</p>}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-medium text-slate-900">From a pasted email or chat thread</h2>
        <p className="mt-1 text-sm text-slate-500">
          Copy the thread text in and we&apos;ll flag anything that looks like a commitment or
          follow-up.
        </p>
        <form onSubmit={importFromPaste} className="mt-3 flex flex-col gap-2">
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={pasteKind === "email"}
                onChange={() => setPasteKind("email")}
              />
              Email
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={pasteKind === "chat"}
                onChange={() => setPasteKind("chat")}
              />
              Chat
            </label>
          </div>
          <textarea
            className="h-40 w-full resize-y rounded border border-slate-300 p-3 text-sm"
            placeholder="Paste the thread here…"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div>
            <button
              type="submit"
              disabled={pasteLoading || !pasteText.trim()}
              className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {pasteLoading ? "Extracting…" : "Extract action items"}
            </button>
          </div>
        </form>
        {pasteError && <p className="mt-2 text-sm text-red-600">{pasteError}</p>}
      </section>

      {pending && (
        <section className="rounded-lg border border-brand-100 bg-brand-50/40 p-4">
          <h2 className="mb-3 font-medium text-slate-900">Review: {pending.label}</h2>
          <ImportReviewList
            candidates={pending.candidates}
            backend={pending.backend}
            sourceType={pending.sourceType}
            sourceUrl={pending.sourceUrl}
            confluencePageId={pending.confluencePageId}
            onAdded={(items: ActionItem[]) => {
              setAddedTotal((n) => n + items.length);
              setPending(null);
              setConfluenceUrl("");
              setPasteText("");
            }}
          />
        </section>
      )}
      {addedTotal > 0 && !pending && (
        <p className="text-sm text-emerald-600">
          {addedTotal} item(s) added so far this session. View them on the{" "}
          <a href="/" className="underline">
            Dashboard
          </a>
          .
        </p>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-medium text-slate-900">Write status back to Confluence</h2>
        <p className="mt-1 text-sm text-slate-500">
          Pushes a synced &ldquo;Action Items&rdquo; table onto the page for every tracked item
          linked to it (title, assignee, status, due date). Safe to re-run — it updates the
          same section in place.
        </p>
        <form onSubmit={pushToConfluence} className="mt-3 flex flex-wrap gap-2">
          <input
            className="min-w-[20rem] flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
            placeholder="Confluence page URL or id to sync open items linked to it"
            value={pushUrl}
            onChange={(e) => setPushUrl(e.target.value)}
          />
          <button
            type="submit"
            disabled={pushBusy || !pushUrl.trim()}
            className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {pushBusy ? "Syncing…" : "Sync to page"}
          </button>
        </form>
        {pushResult && <p className="mt-2 text-sm text-emerald-600">{pushResult}</p>}
        {pushError && <p className="mt-2 text-sm text-red-600">{pushError}</p>}
      </section>
    </div>
  );
}
