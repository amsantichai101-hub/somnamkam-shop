import { describe, expect, it } from "vitest";
import { parseThaiBankNotification } from "../bank-parser";
import { hashChannelToken, listPaymentEventsSince, pushPaymentEvent } from "../payment-queue";

describe("Thai bank notification parser", () => {
  it("parses K PLUS incoming notification", () => {
    const res = parseThaiBankNotification(
      "เงินเข้าบัญชี xxx-x-x1234-x จำนวน 60.00 บาท",
      "K PLUS",
    );
    expect(res).toMatchObject({ amount: 60, bank: "K PLUS" });
  });

  it("parses SCB and Krungthai notifications with commas and satang", () => {
    expect(
      parseThaiBankNotification("คุณได้รับเงิน 1,250.50 บาท จาก นายสมชาย", "SCB EASY"),
    ).toMatchObject({ amount: 1250.5, bank: "SCB" });

    expect(
      parseThaiBankNotification("รับเงินพร้อมเพย์ 80 บาท เข้าบัญชีกรุงไทย"),
    ).toMatchObject({ amount: 80, bank: "Krungthai" });
  });

  it("ignores outgoing transfer notifications", () => {
    expect(
      parseThaiBankNotification("โอนเงินออก 500.00 บาท สำเร็จ", "K PLUS"),
    ).toBeNull();
    expect(
      parseThaiBankNotification("ชำระเงินสำเร็จ 120.00 บาท ที่ร้านกาแฟ", "SCB EASY"),
    ).toBeNull();
  });

  it("ignores unrelated non-payment text", () => {
    expect(parseThaiBankNotification("โปรโมชันพิเศษวันนี้ลด 50 บาท")).toBeNull();
  });
});

describe("Payment event queue", () => {
  it("stores and retrieves events scoped by hashed channel token", async () => {
    const ch = hashChannelToken("snk-test-token-123");
    const before = new Date(Date.now() - 1000).toISOString();

    await pushPaymentEvent(ch, {
      id: "pay-test-1",
      amount: 70,
      bank: "K PLUS",
      reference: null,
      sender: null,
      rawText: "เงินเข้าบัญชี จำนวน 70.00 บาท",
      receivedAt: new Date().toISOString(),
    });

    const events = await listPaymentEventsSince(ch, before);
    expect(events.some((e) => e.id === "pay-test-1" && e.amount === 70)).toBe(true);

    const otherChannel = await listPaymentEventsSince(hashChannelToken("snk-other"), before);
    expect(otherChannel.length).toBe(0);
  });
});
