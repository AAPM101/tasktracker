# Action Item Tracker

One board for the action items scattered across meetings, Confluence pages,
emails, and chat threads. Take meeting notes, generate action items from
them, pull items in from Confluence, and push status back out to Confluence.

## Features

- **Dashboard** (`/`) — every action item in one place, with a tab per
  assignee (auto-generated from whoever's on an item) plus an "Unassigned"
  tab, status filtering, and inline edit of assignee/due date/status.
- **Meetings** (`/meetings`) — create a meeting, take freeform notes, and
  click "Extract action items from notes" to get a reviewable list of
  candidates pulled from what you wrote. Nothing is added until you approve
  it.
- **Import** (`/import`) —
  - Paste a Confluence page URL to pull its content in, extract candidate
    action items, and review/approve them (linked back to that page).
  - Paste an email thread or chat log and do the same.
  - "Write status back to Confluence" pushes a synced **Action Items**
    table (title/assignee/status/due date) onto a page for every tracked
    item linked to it. Re-running it updates the same section in place
    instead of duplicating it.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in what you have; everything is optional
npm run dev
```

Open http://localhost:3000.

## Data storage

Action items and meetings are stored in `data/store.json`, a plain JSON file
managed by `src/lib/db.ts`. That's the app's source of truth — no external
database to stand up. It's git-ignored by default; back it up, sync it, or
swap `src/lib/db.ts` for a real database client later (every read/write in
the app goes through that one module).

## Confluence integration

Set these in `.env.local` to enable importing from and writing back to
Confluence:

| Var | What |
|---|---|
| `CONFLUENCE_BASE_URL` | Your Confluence wiki root, e.g. `https://your-domain.atlassian.net/wiki` |
| `CONFLUENCE_EMAIL` | Atlassian account email that owns the API token |
| `CONFLUENCE_API_TOKEN` | Create one at https://id.atlassian.com/manage-profile/security/api-tokens |

Without these set, the Confluence-related buttons on `/import` return a
clear "not configured" error instead of failing silently — everything else
in the app still works.

Import fetches the page's storage-format body via the Confluence REST API,
strips it to text, and runs it through the extraction engine (below). Push-
back writes an HTML table bounded by `<!-- action-item-tracker:start -->`
/ `...:end -->` markers, so repeated pushes update that one section instead
of piling up duplicates.

## Action item extraction (meeting notes, email, chat, Confluence pages)

`src/lib/extract.ts` turns free text into candidate action items. Two
backends, same output shape:

1. **Heuristic (default, no setup needed)** — pattern matching over lines:
   markdown checkboxes (`- [ ] …`), "action item:" / "follow up" markers,
   and common commitment phrasing ("X will/should/needs to …"). Picks up
   `@mentions` as an assignee guess and ISO dates as a due-date guess.
2. **LLM-assisted (opt-in)** — set `ANTHROPIC_API_KEY` (and optionally
   `ANTHROPIC_MODEL`, defaults to `claude-sonnet-5`) to have Claude read the
   whole text in context and propose action items directly. Falls back to
   the heuristic extractor automatically on any error, so a missing/invalid
   key never breaks the Import flow.

Every candidate is reviewed by a human before it's added — see
`ImportReviewList` — nothing is created automatically.

## Extending to real email/chat ingestion

Today, email and chat go through **paste text in** (`/import`) because
wiring live mailbox/Teams/Slack access needs OAuth app registration and
credentials specific to your org, which isn't something to hardcode. The
extraction engine is already decoupled from the source, so adding a live
adapter is additive:

1. Fetch messages from the provider's API (Microsoft Graph, Gmail API,
   Slack API, …) in a new `src/lib/<provider>.ts`, following the shape of
   `src/lib/confluence.ts`.
2. Feed the message text into `extractActionItems()` from
   `src/lib/extract.ts` — same function the paste-text flow already uses.
3. Reuse `ImportReviewList` for the review/approve UI, passing
   `sourceType: "email" | "chat"` and a link back to the source thread.

## Project structure

```
src/
  app/
    page.tsx                 Dashboard (per-person tabs)
    meetings/                Meeting list, detail, notes → extraction
    import/                  Confluence import + paste-text import + push-back
    api/                     REST routes backing all of the above
  components/                Shared UI (action item row, review list, forms)
  lib/
    db.ts                    JSON-file data layer (the source of truth)
    types.ts                 Shared types
    extract.ts                Heuristic + LLM action-item extraction
    confluence.ts             Confluence REST client (fetch + push-back)
    client.ts                 Typed fetch wrappers used by client components
```

## Known follow-ups

- `npm audit` flags PostCSS advisories nested inside Next.js's own bundled
  build tooling (dev-time only, not attacker-facing input in this app).
  Clearing them means a Next.js 16 major upgrade (`npm audit fix --force`),
  left out of this initial build as an unplanned breaking change — worth
  doing deliberately later.
- No auth/multi-tenancy — this is built for a single person's use, with
  "tabs per person" meaning per-assignee filtering of one shared board, not
  separate logins.
