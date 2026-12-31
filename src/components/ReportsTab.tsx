"use client";

import { useMemo, useState } from "react";
import { BarChart3, Download } from "lucide-react";
import type { Order } from "@/types/pos";
import {
  computeSalesAnalytics,
  formatBaht,
  isSameLocalDay,
  ordersToCsv,
} from "@/lib/pos-utils";

interface ReportsTabProps {
  orders: Order[];
}

export function ReportsTab({ orders }: ReportsTabProps) {
  const [scope, setScope] = useState<"today" | "all">("today");

  const scopedOrders = useMemo(
    () => (scope === "today" ? orders.filter((o) => isSameLocalDay(o.createdAt)) : orders),
    [orders, scope],
  );

  const stats = useMemo(() => computeSalesAnalytics(scopedOrders), [scopedOrders]);

  const promptPayRatio =
    stats.totalRevenue > 0
      ? Math.round((stats.promptPayTotal / stats.totalRevenue) * 100)
      : 0;
  const cashRatio = stats.totalRevenue > 0 ? 100 - promptPayRatio : 0;

  const maxHourly = Math.max(...stats.hourlyBuckets.map((b) => b.total), 1);

  const handleExportCsv = () => {
    const csv = ordersToCsv(scopedOrders);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `somnamkam-sales-${scope}-${dateTag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-3.5 pb-6 pt-3">
      {/* Scope & Export */}
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setScope("today")}
            className={`rounded-lg px-3.5 py-1.5 transition ${
              scope === "today" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            วันนี้
          </button>
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`rounded-lg px-3.5 py-1.5 transition ${
              scope === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            ทั้งหมด
          </button>
        </div>

        <button
          type="button"
          disabled={scopedOrders.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm active:scale-95 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5 text-emerald-600" />
          <span>ส่งออก CSV</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="col-span-2 rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-700 p-4 text-white shadow-md">
          <p className="text-xs font-medium text-emerald-100">
            ยอดขายรวม ({scope === "today" ? "วันนี้" : "ทั้งหมด"})
          </p>
          <p className="tabular-nums mt-1 text-3xl font-bold">
            ฿{formatBaht(stats.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-emerald-100/90">
            {stats.orderCount} บิลสำเร็จ • เฉลี่ย ฿{formatBaht(stats.averageTicket)}/บิล
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
          <p className="text-xs text-slate-500">PromptPay QR</p>
          <p className="tabular-nums mt-1 text-lg font-bold text-sky-700">
            ฿{formatBaht(stats.promptPayTotal)}
          </p>
          <p className="text-[11px] text-slate-400">
            {stats.promptPayCount} บิล ({promptPayRatio}%)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
          <p className="text-xs text-slate-500">เงินสด</p>
          <p className="tabular-nums mt-1 text-lg font-bold text-emerald-700">
            ฿{formatBaht(stats.cashTotal)}
          </p>
          <p className="text-[11px] text-slate-400">
            {stats.cashCount} บิล ({cashRatio}%)
          </p>
        </div>
      </div>

      {/* Split bar */}
      {stats.totalRevenue > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
          <div className="mb-2 flex justify-between text-xs font-semibold">
            <span className="text-sky-700">PromptPay {promptPayRatio}%</span>
            <span className="text-emerald-700">เงินสด {cashRatio}%</span>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className="bg-sky-500 transition-all"
              style={{ width: `${promptPayRatio}%` }}
            />
            <div
              className="bg-emerald-500 transition-all"
              style={{ width: `${cashRatio}%` }}
            />
          </div>
        </div>
      )}

      {/* Hourly sales chart */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-1.5">
          <BarChart3 className="h-4 w-4 text-emerald-600" />
          <h3 className="text-xs font-bold text-slate-800">ยอดขายตามช่วงเวลา</h3>
        </div>
        {stats.hourlyBuckets.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">ยังไม่มีข้อมูลยอดขาย</p>
        ) : (
          <div className="space-y-2">
            {stats.hourlyBuckets.map((bucket) => (
              <div key={bucket.hour} className="flex items-center gap-2 text-xs">
                <span className="tabular-nums w-11 shrink-0 font-medium text-slate-500">
                  {bucket.hour}
                </span>
                <div className="h-5 flex-1 overflow-hidden rounded-lg bg-slate-100">
                  <div
                    className="h-full rounded-lg bg-emerald-500"
                    style={{ width: `${Math.max(6, (bucket.total / maxHourly) * 100)}%` }}
                  />
                </div>
                <span className="tabular-nums w-16 shrink-0 text-right font-semibold text-slate-800">
                  ฿{formatBaht(bucket.total)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top items */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <h3 className="mb-2.5 text-xs font-bold text-slate-800">รายการขายดี</h3>
        {stats.topItems.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">ยังไม่มีรายการขาย</p>
        ) : (
          <div className="space-y-2">
            {stats.topItems.map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="tabular-nums flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">
                    {idx + 1}
                  </span>
                  <span className="truncate font-medium text-slate-800">{item.name}</span>
                  <span className="shrink-0 text-slate-400">×{item.quantity}</span>
                </div>
                <span className="tabular-nums font-bold text-slate-900">
                  ฿{formatBaht(item.revenue)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
