import { NextRequest, NextResponse } from "next/server";
import { createActionItem, createActionItems, listActionItems } from "@/lib/db";
import type { NewActionItem } from "@/lib/db";

export async function GET() {
  const items = await listActionItems();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (Array.isArray(body?.items)) {
    const inputs = (body.items as NewActionItem[]).filter((i) => i?.title?.trim());
    if (inputs.length === 0) {
      return NextResponse.json({ error: "No valid items provided" }, { status: 400 });
    }
    const created = await createActionItems(inputs);
    return NextResponse.json({ items: created }, { status: 201 });
  }

  if (!body?.title || typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  const item = await createActionItem(body as NewActionItem);
  return NextResponse.json({ item }, { status: 201 });
}
