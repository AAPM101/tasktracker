import { NextRequest, NextResponse } from "next/server";
import { ConfluenceNotConfiguredError, fetchConfluencePage } from "@/lib/confluence";
import { extractActionItems } from "@/lib/extract";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const pageUrlOrId = typeof body?.pageUrlOrId === "string" ? body.pageUrlOrId.trim() : "";
  if (!pageUrlOrId) {
    return NextResponse.json({ error: "pageUrlOrId is required" }, { status: 400 });
  }

  try {
    const page = await fetchConfluencePage(pageUrlOrId);
    const result = await extractActionItems(page.bodyText);
    return NextResponse.json({
      page: { id: page.id, title: page.title, url: page.url },
      ...result,
    });
  } catch (err) {
    if (err instanceof ConfluenceNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 501 });
    }
    const message = err instanceof Error ? err.message : "Failed to import from Confluence";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
