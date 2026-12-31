import { NextRequest, NextResponse } from "next/server";

interface PaymentWebhookPayload {
  amount?: unknown;
  reference?: unknown;
  sender?: unknown;
  channel?: unknown;
}

/**
 * Stateless payment callback contract ready for external Thai bank APIs,
 * payment gateways, or an Android Notification Listener bridge.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PaymentWebhookPayload;
    const amount = Number(body.amount);

    if (!Number.isFinite(amount) || amount <= 0 || amount > 99999999.99) {
      return NextResponse.json(
        { ok: false, error: "Invalid payment amount" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      received: {
        amount: Math.round(amount * 100) / 100,
        reference: typeof body.reference === "string" ? body.reference.slice(0, 80) : null,
        sender: typeof body.sender === "string" ? body.sender.slice(0, 80) : null,
        channel: typeof body.channel === "string" ? body.channel.slice(0, 40) : "promptpay",
        receivedAt: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }
}
