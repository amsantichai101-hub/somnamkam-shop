import { describe, expect, it } from "vitest";
import {
  addQuickAmount,
  applyNumpadKey,
  computeSalesAnalytics,
  generateReceiptNo,
  ordersToCsv,
  parseAmountInput,
} from "../pos-utils";
import type { Order } from "@/types/pos";

describe("POS numpad and utilities", () => {
  it("handles numpad digit entry, decimal cap, 00, backspace, and clear", () => {
    let val = "";
    val = applyNumpadKey(val, "1");
    val = applyNumpadKey(val, "5");
    val = applyNumpadKey(val, "0");
    expect(val).toBe("150");

    val = applyNumpadKey(val, ".");
    val = applyNumpadKey(val, "5");
    val = applyNumpadKey(val, "0");
    val = applyNumpadKey(val, "9"); // ignored beyond 2 decimals
    expect(val).toBe("150.50");
    expect(parseAmountInput(val)).toBe(150.5);

    val = applyNumpadKey(val, "BACKSPACE");
    expect(val).toBe("150.5");

    val = applyNumpadKey(val, "C");
    expect(val).toBe("");

    expect(applyNumpadKey("", ".")).toBe("0.");
    expect(applyNumpadKey("2", "00")).toBe("200");
  });

  it("adds quick preset amounts cleanly", () => {
    expect(addQuickAmount("", 50)).toBe("50");
    expect(addQuickAmount("50", 100)).toBe("150");
    expect(addQuickAmount("12.5", 20)).toBe("32.50");
  });

  it("generates sequential daily receipt numbers", () => {
    const fixedDate = new Date("2026-12-31T10:00:00.000Z");
    const first = generateReceiptNo([], fixedDate);
    expect(first).toBe("SNK-261231-001");

    const mockOrder: Order = {
      id: "1",
      receiptNo: first,
      items: [],
      total: 100,
      paymentMethod: "promptpay",
      status: "completed",
      source: "quick",
      createdAt: fixedDate.toISOString(),
    };
    expect(generateReceiptNo([mockOrder], fixedDate)).toBe("SNK-261231-002");
  });

  it("computes sales analytics excluding voided orders and exports UTF-8 BOM CSV", () => {
    const orders: Order[] = [
      {
        id: "1",
        receiptNo: "SNK-261231-001",
        items: [{ productId: "p1", name: "ชาไทยเย็น", unitPrice: 50, quantity: 2, subtotal: 100 }],
        total: 100,
        paymentMethod: "promptpay",
        status: "completed",
        source: "catalog",
        createdAt: "2026-12-31T03:00:00.000Z",
      },
      {
        id: "2",
        receiptNo: "SNK-261231-002",
        items: [{ productId: null, name: "รับชำระด่วน", unitPrice: 60, quantity: 1, subtotal: 60 }],
        total: 60,
        paymentMethod: "cash",
        status: "completed",
        source: "quick",
        createdAt: "2026-12-31T04:00:00.000Z",
      },
      {
        id: "3",
        receiptNo: "SNK-261231-003",
        items: [{ productId: null, name: "บิลยกเลิก", unitPrice: 500, quantity: 1, subtotal: 500 }],
        total: 500,
        paymentMethod: "promptpay",
        status: "voided",
        source: "quick",
        createdAt: "2026-12-31T04:30:00.000Z",
      },
    ];

    const stats = computeSalesAnalytics(orders);
    expect(stats.totalRevenue).toBe(160);
    expect(stats.orderCount).toBe(2);
    expect(stats.voidedCount).toBe(1);
    expect(stats.promptPayTotal).toBe(100);
    expect(stats.cashTotal).toBe(60);
    expect(stats.averageTicket).toBe(80);
    expect(stats.topItems[0]?.name).toBe("ชาไทยเย็น");

    const csv = ordersToCsv(orders);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("SNK-261231-001");
    expect(csv).toContain("ชาไทยเย็น x2");
  });
});
