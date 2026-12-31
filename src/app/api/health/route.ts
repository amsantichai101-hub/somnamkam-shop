import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "somnamkam-shop",
    timestamp: new Date().toISOString(),
  });
}
