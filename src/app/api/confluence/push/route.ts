import { NextRequest, NextResponse } from "next/server";
import {
  ConfluenceNotConfiguredError,
  extractPageId,
  pushActionItemsToConfluence,
} from "@/lib/confluence";
import { listActionItems } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const pageUrlOrId = typeof body?.pageUrlOrId === "string" ? body.pageUrlOrId.trim() : "";
  const actionItemIds: string[] = Array.isArray(body?.actionItemIds) ? body.actionItemIds : [];

  if (!pageUrlOrId) {
    return NextResponse.json({ error: "pageUrlOrId is required" }, { status: 400 });
  }

  const targetPageId = extractPageId(pageUrlOrId);
  const all = await listActionItems();
  const items = (
    actionItemIds.length > 0
      ? all.filter((i) => actionItemIds.includes(i.id))
      : all.filter((i) => i.confluencePageId && i.confluencePageId === targetPageId)
  ).map((i) => ({
    title: i.title,
    assignee: i.assignee,
    status: i.status,
    dueDate: i.dueDate,
  }));

  try {
    const result = await pushActionItemsToConfluence(pageUrlOrId, items);
    return NextResponse.json({ ok: true, ...result, itemCount: items.length });
  } catch (err) {
    if (err instanceof ConfluenceNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 501 });
    }
    const message = err instanceof Error ? err.message : "Failed to push to Confluence";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
