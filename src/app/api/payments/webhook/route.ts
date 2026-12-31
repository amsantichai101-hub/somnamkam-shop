import { NextRequest, NextResponse } from "next/server";
import { parseThaiBankNotification } from "@/lib/bank-parser";
import {
  getPaymentStorageMode,
  hashChannelToken,
  pushPaymentEvent,
  type IncomingPaymentEvent,
} from "@/lib/payment-queue";

interface PaymentWebhookBody {
  amount?: unknown;
  rawText?: unknown;
  text?: unknown;
  message?: unknown;
  bank?: unknown;
  app?: unknown;
  reference?: unknown;
  sender?: unknown;
  token?: unknown;
}

/**
 * Receives real-time incoming payment notifications from:
 * 1) Android notification forwarders (MacroDroid / Tasker) reading K PLUS, SCB, Krungthai, etc.
 * 2) Payment Gateways / Bank API webhooks.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PaymentWebhookBody;
    const token = String(
      request.headers.get("x-webhook-token") ??
        request.nextUrl.searchParams.get("token") ??
        body.token ??
        "",
    ).trim();

    if (process.env.WEBHOOK_SECRET && token !== process.env.WEBHOOK_SECRET) {
      return NextResponse.json({ ok: false, error: "Unauthorized token" }, { status: 401 });
    }

    let amount = Number(body.amount);
    let bank =
      typeof body.bank === "string" && body.bank.trim()
        ? body.bank.trim().slice(0, 40)
        : "PromptPay";
    let rawText: string | null = null;

    const candidateText = [body.rawText, body.text, body.message].find(
      (v): v is string => typeof v === "string" && v.trim().length > 0,
    );

    if ((!Number.isFinite(amount) || amount <= 0) && candidateText) {
      const parsed = parseThaiBankNotification(
        candidateText,
        typeof body.app === "string" ? body.app : undefined,
      );
      if (!parsed) {
        return NextResponse.json({
          ok: true,
          ignored: true,
          reason: "outgoing_or_unrecognized_notification",
        });
      }
      amount = parsed.amount;
      bank = parsed.bank;
      rawText = parsed.rawText;
    }

    if (!Number.isFinite(amount) || amount <= 0 || amount > 99999999.99) {
      return NextResponse.json(
        { ok: false, error: "Invalid payment amount" },
        { status: 400 },
      );
    }

    const event: IncomingPaymentEvent = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      amount: Math.round(amount * 100) / 100,
      bank,
      reference:
        typeof body.reference === "string" ? body.reference.trim().slice(0, 80) : null,
      sender:
        typeof body.sender === "string" ? body.sender.trim().slice(0, 80) : null,
      rawText,
      receivedAt: new Date().toISOString(),
    };

    if (token.length >= 6) {
      await pushPaymentEvent(hashChannelToken(token), event);
    }

    return NextResponse.json({
      ok: true,
      queued: token.length >= 6,
      storage: getPaymentStorageMode(),
      received: event,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }
}
