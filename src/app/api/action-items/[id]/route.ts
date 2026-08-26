import { NextRequest, NextResponse } from "next/server";
import { deleteActionItem, getActionItem, updateActionItem } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const item = await getActionItem(params.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const patch = await req.json();
  const item = await updateActionItem(params.id, patch);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const ok = await deleteActionItem(params.id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
