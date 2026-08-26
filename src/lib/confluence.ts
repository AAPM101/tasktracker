// Thin client for the Confluence Cloud REST API. Configured entirely via env
// vars (see .env.example) so no secrets live in source. Used by the Import
// flow to (a) pull a page's content in for action-item extraction and (b)
// push a synced "Action Items" table back onto that page.

export interface ConfluenceConfig {
  baseUrl: string;
  email: string;
  apiToken: string;
}

export interface ConfluencePage {
  id: string;
  title: string;
  url: string;
  /** Plain text rendering of the page body, for extraction. */
  bodyText: string;
  /** Raw storage-format HTML, needed to compute an updated body on push-back. */
  bodyStorage: string;
  version: number;
}

export class ConfluenceNotConfiguredError extends Error {
  constructor() {
    super(
      "Confluence isn't configured. Set CONFLUENCE_BASE_URL, CONFLUENCE_EMAIL, and CONFLUENCE_API_TOKEN.",
    );
    this.name = "ConfluenceNotConfiguredError";
  }
}

export function getConfluenceConfig(): ConfluenceConfig | null {
  const baseUrl = process.env.CONFLUENCE_BASE_URL;
  const email = process.env.CONFLUENCE_EMAIL;
  const apiToken = process.env.CONFLUENCE_API_TOKEN;
  if (!baseUrl || !email || !apiToken) return null;
  return { baseUrl: baseUrl.replace(/\/+$/, ""), email, apiToken };
}

function authHeader(config: ConfluenceConfig): string {
  const token = Buffer.from(`${config.email}:${config.apiToken}`).toString("base64");
  return `Basic ${token}`;
}

/** Accepts either a raw numeric page id, or a full Confluence page URL. */
export function extractPageId(pageUrlOrId: string): string | null {
  const trimmed = pageUrlOrId.trim();
  if (/^\d+$/.test(trimmed)) return trimmed;
  // Matches .../pages/123456789/Page+Title or .../pages/123456789
  const match = trimmed.match(/\/pages\/(\d+)/);
  if (match) return match[1];
  return null;
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function fetchConfluencePage(pageUrlOrId: string): Promise<ConfluencePage> {
  const config = getConfluenceConfig();
  if (!config) throw new ConfluenceNotConfiguredError();

  const pageId = extractPageId(pageUrlOrId);
  if (!pageId) {
    throw new Error(
      "Couldn't find a page id in that input. Paste the full Confluence page URL or its numeric id.",
    );
  }

  const res = await fetch(
    `${config.baseUrl}/rest/api/content/${pageId}?expand=body.storage,version,space`,
    { headers: { authorization: authHeader(config), accept: "application/json" } },
  );
  if (!res.ok) {
    throw new Error(`Confluence returned ${res.status} fetching page ${pageId}`);
  }
  const data = await res.json();
  const storage: string = data?.body?.storage?.value ?? "";

  return {
    id: pageId,
    title: data?.title ?? `Page ${pageId}`,
    url: `${config.baseUrl}${data?._links?.webui ?? ""}`,
    bodyText: stripHtml(storage),
    bodyStorage: storage,
    version: data?.version?.number ?? 1,
  };
}

export interface SyncedActionItem {
  title: string;
  assignee: string;
  status: string;
  dueDate: string | null;
}

const SYNC_START = "<!-- action-item-tracker:start -->";
const SYNC_END = "<!-- action-item-tracker:end -->";

function renderActionItemsTable(items: SyncedActionItem[]): string {
  const rows = items
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.title)}</td>
        <td>${escapeHtml(item.assignee || "Unassigned")}</td>
        <td>${escapeHtml(item.status)}</td>
        <td>${escapeHtml(item.dueDate ?? "")}</td>
      </tr>`,
    )
    .join("\n");

  return `${SYNC_START}
<h2>Action Items (synced from Action Item Tracker)</h2>
<table>
  <thead>
    <tr><th>Title</th><th>Assignee</th><th>Status</th><th>Due date</th></tr>
  </thead>
  <tbody>
    ${rows || '<tr><td colspan="4">No open action items.</td></tr>'}
  </tbody>
</table>
${SYNC_END}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Writes (or replaces) an "Action Items" section on the page, bounded by
 * sync markers so repeated pushes update in place instead of duplicating.
 */
export async function pushActionItemsToConfluence(
  pageUrlOrId: string,
  items: SyncedActionItem[],
): Promise<{ url: string; version: number }> {
  const config = getConfluenceConfig();
  if (!config) throw new ConfluenceNotConfiguredError();

  const page = await fetchConfluencePage(pageUrlOrId);
  const section = renderActionItemsTable(items);

  let newBody: string;
  if (page.bodyStorage.includes(SYNC_START) && page.bodyStorage.includes(SYNC_END)) {
    const startIdx = page.bodyStorage.indexOf(SYNC_START);
    const endIdx = page.bodyStorage.indexOf(SYNC_END) + SYNC_END.length;
    newBody =
      page.bodyStorage.slice(0, startIdx) + section + page.bodyStorage.slice(endIdx);
  } else {
    newBody = `${page.bodyStorage}\n${section}`;
  }

  const res = await fetch(`${config.baseUrl}/rest/api/content/${page.id}`, {
    method: "PUT",
    headers: {
      authorization: authHeader(config),
      "content-type": "application/json",
    },
    body: JSON.stringify({
      id: page.id,
      type: "page",
      title: page.title,
      version: { number: page.version + 1 },
      body: { storage: { value: newBody, representation: "storage" } },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Confluence update failed (${res.status}): ${body.slice(0, 300)}`);
  }

  return { url: page.url, version: page.version + 1 };
}
