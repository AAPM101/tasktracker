import { NextRequest, NextResponse } from "next/server";
import { createMeeting, listMeetings } from "@/lib/db";

export async function GET() {
  const meetings = await listMeetings();
  return NextResponse.json({ meetings });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body?.title || typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }
  const meeting = await createMeeting(body);
  return NextResponse.json({ meeting }, { status: 201 });
}
