import type { ExtractedCandidate } from "./types";

// Turns free-form text (meeting notes, a pasted email thread, a chat export,
// or a Confluence page's body) into a list of candidate action items for a
// human to review and approve. Two backends:
//
//   1. Heuristic (default, always available): pattern-matching over lines —
//      checkboxes, "action item:" markers, common commitment phrasing.
//   2. LLM-assisted (opt-in via ANTHROPIC_API_KEY): asks Claude to read the
//      whole text in context and propose action items with assignee/due-date
//      guesses. Falls back to the heuristic extractor on any error so the
//      Import flow never breaks just because the API key is missing or a
//      request fails.
//
// Both return the same ExtractedCandidate[] shape so callers (the Confluence
// import route and the paste-text import route) don't need to care which
// backend ran.

const CHECKBOX_RE = /^\s*[-*]\s*\[[ xX]\]\s*(.+)$/;
const MARKER_RE =
  /\b(action item|action items|action:|to-?do|follow[- ]?up)\s*[:\-]?\s*(.+)/i;
const COMMITMENT_RE =
  /\b(will|should|needs? to|must|has to|to)\b.*\b(send|update|follow up|review|schedule|finish|complete|prepare|draft|share|fix|investigate|reach out|confirm|circle back|create|write|set up)\b/i;
// A second name-part is only captured when it's Capitalized, so "@Sam will…"
// yields "Sam" (not "Sam will") while "@Sam Lee" still yields "Sam Lee".
const MENTION_RE = /@([A-Za-z][\w.'-]*(?:\s[A-Z][\w.'-]*)?)/;
const ISO_DATE_RE = /\b\d{4}-\d{2}-\d{2}\b/;
const RELATIVE_DATE_RE =
  /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|eod|end of day|end of week|tomorrow|next week|[a-z]+ \d{1,2}(st|nd|rd|th)?)\b/i;

function cleanTitle(line: string): string {
  return line
    .replace(CHECKBOX_RE, "$1")
    .replace(/^[-*•]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function guessAssignee(line: string): string {
  const mention = line.match(MENTION_RE);
  if (mention) return mention[1].trim();
  return "";
}

function guessDueDate(line: string): string | null {
  const iso = line.match(ISO_DATE_RE);
  if (iso) return iso[0];
  // Relative phrases ("by Friday") are surfaced in the excerpt for a human
  // to translate into a real date rather than guessed at automatically.
  return null;
}

function isLikelyCandidate(line: string): boolean {
  if (CHECKBOX_RE.test(line)) return true;
  if (MARKER_RE.test(line)) return true;
  if (COMMITMENT_RE.test(line) && line.trim().length > 8) return true;
  if (RELATIVE_DATE_RE.test(line) && MENTION_RE.test(line)) return true;
  return false;
}

export function heuristicExtract(text: string): ExtractedCandidate[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const candidates: ExtractedCandidate[] = [];
  lines.forEach((line, idx) => {
    if (!isLikelyCandidate(line)) return;
    const markerMatch = line.match(MARKER_RE);
    const rawTitle = markerMatch ? markerMatch[2] : cleanTitle(line);
    const title = cleanTitle(rawTitle);
    if (!title) return;
    candidates.push({
      key: `h-${idx}`,
      title,
      assigneeGuess: guessAssignee(line),
      dueDateGuess: guessDueDate(line),
      excerpt: line,
    });
  });

  return dedupe(candidates);
}

function dedupe(candidates: ExtractedCandidate[]): ExtractedCandidate[] {
  const seen = new Set<string>();
  return candidates.filter((c) => {
    const norm = c.title.toLowerCase();
    if (seen.has(norm)) return false;
    seen.add(norm);
    return true;
  });
}

interface AnthropicCandidate {
  title: string;
  assignee?: string;
  dueDate?: string;
  excerpt?: string;
}

async function llmExtract(text: string): Promise<ExtractedCandidate[] | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";
  const prompt = `You read meeting notes, emails, and chat threads and pull out concrete action items — things someone committed to do, was asked to do, or that clearly need follow-up. Ignore FYI statements, decisions with no owner or next step, and general discussion.

Return ONLY a JSON array (no prose, no markdown fences). Each element:
{"title": "short imperative summary", "assignee": "name if stated or implied, else empty string", "dueDate": "ISO yyyy-mm-dd if a concrete date is stated, else empty string", "excerpt": "the source sentence/line"}

If there are no action items, return [].

Text:
"""
${text.slice(0, 12000)}
"""`;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const textBlock = data?.content?.find((b: { type: string }) => b.type === "text");
    if (!textBlock?.text) return null;

    const jsonMatch = textBlock.text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as AnthropicCandidate[];

    return parsed
      .filter((c) => c.title && c.title.trim())
      .map((c, idx) => ({
        key: `l-${idx}`,
        title: c.title.trim(),
        assigneeGuess: (c.assignee ?? "").trim(),
        dueDateGuess: ISO_DATE_RE.test(c.dueDate ?? "") ? (c.dueDate as string) : null,
        excerpt: (c.excerpt ?? c.title).trim(),
      }));
  } catch {
    return null;
  }
}

export interface ExtractResult {
  candidates: ExtractedCandidate[];
  backend: "llm" | "heuristic";
}

export async function extractActionItems(text: string): Promise<ExtractResult> {
  const llmResult = await llmExtract(text);
  if (llmResult) {
    return { candidates: llmResult, backend: "llm" };
  }
  return { candidates: heuristicExtract(text), backend: "heuristic" };
}
