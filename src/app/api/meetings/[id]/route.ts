import { NextRequest, NextResponse } from "next/server";
import {
  deleteMeeting,
  getMeeting,
  listActionItemsForMeeting,
  updateMeeting,
} from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const meeting = await getMeeting(params.id);
  if (!meeting) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const actionItems = await listActionItemsForMeeting(params.id);
  return NextResponse.json({ meeting, actionItems });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const patch = await req.json();
  const meeting = await updateMeeting(params.id, patch);
  if (!meeting) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ meeting });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const ok = await deleteMeeting(params.id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
