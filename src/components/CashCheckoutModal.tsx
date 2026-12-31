"use client";

import { useEffect, useState } from "react";
import { Banknote, CheckCircle2, X } from "lucide-react";
import { formatBaht } from "@/lib/pos-utils";

interface CashCheckoutModalProps {
  open: boolean;
  amount: number;
  onClose: () => void;
  onConfirmCash: (cashReceived: number, changeAmount: number) => void;
}

const BANKNOTES = [20, 50, 100, 500, 1000];

export function CashCheckoutModal({
  open,
  amount,
  onClose,
  onConfirmCash,
}: CashCheckoutModalProps) {
  const [cashText, setCashText] = useState("");

  useEffect(() => {
    if (open) {
      setCashText(amount > 0 ? String(amount) : "");
    }
  }, [open, amount]);

  if (!open) return null;

  const cashReceived = Number(cashText) || 0;
  const changeAmount = Math.max(0, Math.round((cashReceived - amount) * 100) / 100);
  const isEnough = amount > 0 && cashReceived >= amount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="รับชำระเงินสด"
    >
      <div className="safe-pb w-full max-w-[460px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">รับชำระเงินสด</h2>
              <p className="text-xs text-slate-500">คำนวณเงินทอนอัตโนมัติ</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">ยอดที่ต้องชำระ</p>
            <p className="tabular-nums text-2xl font-bold text-slate-900">
              ฿{formatBaht(amount)}
            </p>
          </div>
          <div
            className={`rounded-2xl p-3 ${
              isEnough ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
            }`}
          >
            <p className="text-xs opacity-80">เงินทอน</p>
            <p className="tabular-nums text-2xl font-bold">
              {isEnough ? `฿${formatBaht(changeAmount)}` : "ไม่พอ"}
            </p>
          </div>
        </div>

        <label className="mb-1.5 block text-xs font-semibold text-slate-600">
          รับเงินมา (บาท)
        </label>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={cashText}
          onChange={(e) => setCashText(e.target.value)}
          className="tabular-nums mb-3 h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-xl font-bold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
        />

        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCashText(String(amount))}
            className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 active:scale-95"
          >
            รับพอดี (฿{formatBaht(amount)})
          </button>
          {BANKNOTES.map((note) => (
            <button
              key={note}
              type="button"
              onClick={() => setCashText(String(note))}
              className="tabular-nums rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 active:scale-95"
            >
              ฿{note}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!isEnough}
          onClick={() => onConfirmCash(cashReceived, changeAmount)}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-md shadow-emerald-600/20 active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
        >
          <CheckCircle2 className="h-5 w-5" />
          <span>ยืนยันรับเงินสด ฿{formatBaht(amount)}</span>
        </button>
      </div>
    </div>
  );
}
