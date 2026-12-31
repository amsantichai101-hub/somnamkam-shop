import type { Order } from "@/types/pos";

export function formatBaht(amount: number, options?: { showDecimals?: boolean }): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasCents = Math.round(safe * 100) % 100 !== 0;
  const useDecimals = options?.showDecimals ?? hasCents;

  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: useDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatTimeTH(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDateTimeTH(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("th-TH", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function isSameLocalDay(iso: string, refDate: Date = new Date()): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth() &&
    d.getDate() === refDate.getDate()
  );
}

/**
 * Pure numpad reducer for reliable mobile POS amount entry.
 * Max value capped at 999,999.99, max 2 decimal places.
 */
export function applyNumpadKey(current: string, key: string): string {
  if (key === "C") return "";

  if (key === "BACKSPACE") {
    return current.length <= 1 ? "" : current.slice(0, -1);
  }

  if (key === ".") {
    if (current.includes(".")) return current;
    return current === "" ? "0." : `${current}.`;
  }

  if (key === "00") {
    if (current === "" || current === "0") return "";
    if (current.includes(".")) {
      const [, dec] = current.split(".");
      if (dec.length >= 2) return current;
      if (dec.length === 1) return `${current}0`;
      return `${current}00`;
    }
    const candidate = `${current}00`;
    return Number(candidate) <= 999999.99 ? candidate : current;
  }

  if (!/^\d$/.test(key)) return current;

  if (current === "0") {
    return key === "0" ? "0" : key;
  }

  if (current.includes(".")) {
    const [, dec] = current.split(".");
    if (dec.length >= 2) return current;
    return `${current}${key}`;
  }

  const candidate = `${current}${key}`;
  if (Number(candidate) > 999999.99) return current;
  return candidate;
}

export function addQuickAmount(current: string, delta: number): string {
  const currentNum = parseAmountInput(current);
  const next = Math.min(999999.99, Math.round((currentNum + delta) * 100) / 100);
  if (next <= 0) return "";
  return Number.isInteger(next) ? String(next) : next.toFixed(2);
}

export function parseAmountInput(raw: string): number {
  if (!raw) return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

export function generateReceiptNo(existingOrders: Order[], now: Date = new Date()): string {
  const yyyy = now.getFullYear().toString().slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const prefix = `SNK-${yyyy}${mm}${dd}-`;
  const todayCount = existingOrders.filter((o) => o.receiptNo.startsWith(prefix)).length;
  return `${prefix}${String(todayCount + 1).padStart(3, "0")}`;
}

export interface SalesAnalytics {
  totalRevenue: number;
  orderCount: number;
  voidedCount: number;
  averageTicket: number;
  promptPayTotal: number;
  promptPayCount: number;
  cashTotal: number;
  cashCount: number;
  hourlyBuckets: { hour: string; total: number; count: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
}

export function computeSalesAnalytics(orders: Order[]): SalesAnalytics {
  const completed = orders.filter((o) => o.status === "completed");
  const voidedCount = orders.filter((o) => o.status === "voided").length;

  let totalRevenue = 0;
  let promptPayTotal = 0;
  let promptPayCount = 0;
  let cashTotal = 0;
  let cashCount = 0;

  const hourMap = new Map<number, { total: number; count: number }>();
  const itemMap = new Map<string, { quantity: number; revenue: number }>();

  for (const order of completed) {
    totalRevenue += order.total;
    if (order.paymentMethod === "promptpay") {
      promptPayTotal += order.total;
      promptPayCount += 1;
    } else {
      cashTotal += order.total;
      cashCount += 1;
    }

    const hour = new Date(order.createdAt).getHours();
    if (!Number.isNaN(hour)) {
      const bucket = hourMap.get(hour) ?? { total: 0, count: 0 };
      bucket.total += order.total;
      bucket.count += 1;
      hourMap.set(hour, bucket);
    }

    for (const item of order.items) {
      const existing = itemMap.get(item.name) ?? { quantity: 0, revenue: 0 };
      existing.quantity += item.quantity;
      existing.revenue += item.subtotal;
      itemMap.set(item.name, existing);
    }
  }

  const hourlyBuckets = Array.from(hourMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([h, stats]) => ({
      hour: `${String(h).padStart(2, "0")}:00`,
      total: Math.round(stats.total * 100) / 100,
      count: stats.count,
    }));

  const topItems = Array.from(itemMap.entries())
    .map(([name, stats]) => ({
      name,
      quantity: stats.quantity,
      revenue: Math.round(stats.revenue * 100) / 100,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    orderCount: completed.length,
    voidedCount,
    averageTicket:
      completed.length > 0 ? Math.round((totalRevenue / completed.length) * 100) / 100 : 0,
    promptPayTotal: Math.round(promptPayTotal * 100) / 100,
    promptPayCount,
    cashTotal: Math.round(cashTotal * 100) / 100,
    cashCount,
    hourlyBuckets,
    topItems,
  };
}

export function ordersToCsv(orders: Order[]): string {
  const escape = (val: string | number) => {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };

  const headers = [
    "เลขใบเสร็จ",
    "วันเวลา",
    "รายการ",
    "ยอดรวม (บาท)",
    "ช่องทางชำระ",
    "สถานะ",
    "หมายเหตุ",
  ];

  const rows = orders.map((order) => [
    order.receiptNo,
    formatDateTimeTH(order.createdAt),
    order.items.map((i) => `${i.name} x${i.quantity}`).join(" / "),
    order.total.toFixed(2),
    order.paymentMethod === "promptpay" ? "PromptPay" : "เงินสด",
    order.status === "completed" ? "สำเร็จ" : "ยกเลิก",
    order.note ?? "",
  ]);

  // UTF-8 BOM for Thai compatibility in Microsoft Excel
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escape).join(",")).join("\r\n")}`;
}
