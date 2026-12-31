"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  Banknote,
  QrCode,
  Receipt,
  Volume2,
  X,
} from "lucide-react";
import type { Order, PaymentMethod } from "@/types/pos";
import {
  formatBaht,
  formatDateTimeTH,
  formatTimeTH,
  isSameLocalDay,
} from "@/lib/pos-utils";

interface OrdersTabProps {
  shopName: string;
  orders: Order[];
  onVoidOrder: (orderId: string) => void;
  onReplayVoice: (amount: number) => void;
}

export function OrdersTab({
  shopName,
  orders,
  onVoidOrder,
  onReplayVoice,
}: OrdersTabProps) {
  const [dateScope, setDateScope] = useState<"today" | "all">("today");
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethod>("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (dateScope === "today" && !isSameLocalDay(o.createdAt)) return false;
      if (methodFilter !== "all" && o.paymentMethod !== methodFilter) return false;
      return true;
    });
  }, [orders, dateScope, methodFilter]);

  const completedTotal = useMemo(
    () =>
      filtered
        .filter((o) => o.status === "completed")
        .reduce((sum, o) => sum + o.total, 0),
    [filtered],
  );

  return (
    <div className="flex flex-1 flex-col px-3.5 pb-6 pt-3">
      {/* Filters */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDateScope("today")}
            className={`rounded-lg px-3 py-1.5 transition ${
              dateScope === "today" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            วันนี้
          </button>
          <button
            type="button"
            onClick={() => setDateScope("all")}
            className={`rounded-lg px-3 py-1.5 transition ${
              dateScope === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            ทั้งหมด
          </button>
        </div>

        <div className="inline-flex gap-1 text-xs font-semibold">
          {(["all", "promptpay", "cash"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`rounded-xl px-2.5 py-1.5 transition ${
                methodFilter === m
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {m === "all" ? "ทั้งหมด" : m === "promptpay" ? "QR" : "เงินสด"}
            </button>
          ))}
        </div>
      </div>

      {/* Summary bar */}
      <div className="mb-3 flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm border border-slate-200/80">
        <div>
          <p className="text-xs text-slate-500">
            ยอดขาย ({filtered.filter((o) => o.status === "completed").length} บิล)
          </p>
          <p className="tabular-nums text-xl font-bold text-emerald-700">
            ฿{formatBaht(completedTotal)}
          </p>
        </div>
        <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
          แตะบิลเพื่อดูใบเสร็จ
        </span>
      </div>

      {/* Orders List */}
      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white py-14 text-center text-slate-400">
          <Receipt className="mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm font-medium text-slate-500">ยังไม่มีรายการขาย</p>
          <p className="mt-1 text-xs">ยอดรับชำระจากหน้าแรกและหน้าขายสินค้าจะแสดงที่นี่</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((order) => {
            const isVoided = order.status === "voided";
            const summaryText =
              order.items.length === 1 && order.source === "quick"
                ? order.note || "รับเงินด่วน"
                : order.items.map((i) => `${i.name} ×${i.quantity}`).join(", ");
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  setSelectedOrder(order);
                  setConfirmVoidId(null);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left shadow-sm transition active:scale-[0.99] ${
                  isVoided
                    ? "border-slate-200 bg-slate-50 opacity-70"
                    : "border-slate-200/80 bg-white"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      order.paymentMethod === "promptpay"
                        ? "bg-sky-50 text-sky-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {order.paymentMethod === "promptpay" ? (
                      <QrCode className="h-5 w-5" />
                    ) : (
                      <Banknote className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="tabular-nums text-xs font-bold text-slate-700">
                        {order.receiptNo}
                      </span>
                      {isVoided && (
                        <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          ยกเลิก
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">{summaryText}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {dateScope === "today"
                        ? formatTimeTH(order.createdAt)
                        : formatDateTimeTH(order.createdAt)}{" "}
                      • {order.paymentMethod === "promptpay" ? "PromptPay" : "เงินสด"}
                    </p>
                  </div>
                </div>
                <span
                  className={`tabular-nums shrink-0 text-base font-bold ${
                    isVoided ? "text-slate-400 line-through" : "text-slate-900"
                  }`}
                >
                  ฿{formatBaht(order.total)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Receipt Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดใบเสร็จ"
        >
          <div className="safe-pb w-full max-w-[440px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">ใบเสร็จรับเงิน</h2>
                <p className="tabular-nums text-xs text-slate-500">
                  {selectedOrder.receiptNo} • {formatDateTimeTH(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="ปิดใบเสร็จ"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="text-center font-bold text-slate-900">{shopName}</p>
              <p className="mb-3 text-center text-xs text-slate-500">
                {selectedOrder.paymentMethod === "promptpay"
                  ? "ชำระผ่าน PromptPay QR"
                  : "ชำระด้วยเงินสด"}
                {selectedOrder.status === "voided" ? " (ยกเลิกแล้ว)" : ""}
              </p>

              <div className="space-y-1.5 border-y border-dashed border-slate-200 py-2.5 text-xs">
                {selectedOrder.items.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="flex justify-between gap-2">
                    <span className="text-slate-700">
                      {item.name} ×{item.quantity}
                    </span>
                    <span className="tabular-nums font-medium text-slate-900">
                      ฿{formatBaht(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <span className="font-bold text-slate-700">ยอดรวมสุทธิ</span>
                <span className="tabular-nums text-xl font-bold text-emerald-700">
                  ฿{formatBaht(selectedOrder.total)}
                </span>
              </div>

              {selectedOrder.paymentMethod === "cash" &&
                typeof selectedOrder.cashReceived === "number" && (
                  <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
                    <div className="flex justify-between">
                      <span>รับเงินสด</span>
                      <span className="tabular-nums">
                        ฿{formatBaht(selectedOrder.cashReceived)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>เงินทอน</span>
                      <span className="tabular-nums">
                        ฿{formatBaht(selectedOrder.changeAmount ?? 0)}
                      </span>
                    </div>
                  </div>
                )}

              {selectedOrder.note && (
                <p className="mt-2 text-xs text-slate-500">หมายเหตุ: {selectedOrder.note}</p>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onReplayVoice(selectedOrder.total)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-bold text-white active:scale-[0.98]"
              >
                <Volume2 className="h-4 w-4" />
                <span>พูดแจ้งยอดรับเงินซ้ำ</span>
              </button>

              {selectedOrder.status === "completed" &&
                (confirmVoidId === selectedOrder.id ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmVoidId(null)}
                      className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-slate-200 text-xs font-semibold text-slate-600"
                    >
                      ไม่ยกเลิก
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onVoidOrder(selectedOrder.id);
                        setSelectedOrder(null);
                        setConfirmVoidId(null);
                      }}
                      className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-rose-600 text-xs font-bold text-white"
                    >
                      ยืนยันยกเลิกบิลนี้
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmVoidId(selectedOrder.id)}
                    className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700"
                  >
                    <Ban className="h-4 w-4" />
                    <span>ยกเลิกบิล (Void)</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
