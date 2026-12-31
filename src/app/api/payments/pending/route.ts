import { NextRequest, NextResponse } from "next/server";
import {
  getPaymentStorageMode,
  hashChannelToken,
  listPaymentEventsSince,
} from "@/lib/payment-queue";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = String(
    request.headers.get("x-webhook-token") ??
      request.nextUrl.searchParams.get("token") ??
      "",
  ).trim();

  if (token.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Missing or invalid channel token" },
      { status: 400 },
    );
  }

  const since = request.nextUrl.searchParams.get("since");
  const events = await listPaymentEventsSince(hashChannelToken(token), since);

  return NextResponse.json({
    ok: true,
    storage: getPaymentStorageMode(),
    serverTime: new Date().toISOString(),
    events,
  });
}
