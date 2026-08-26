import { NextRequest, NextResponse } from "next/server";
import { extractActionItems } from "@/lib/extract";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const text = typeof body?.text === "string" ? body.text : "";
  if (!text.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  const result = await extractActionItems(text);
  return NextResponse.json(result);
}
