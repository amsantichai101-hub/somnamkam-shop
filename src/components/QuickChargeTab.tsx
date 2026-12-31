"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CheckCircle2,
  Delete,
  Grid2x2,
  Maximize2,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { ShopSettings } from "@/types/pos";
import { PromptPayQr } from "./PromptPayQr";
import {
  addQuickAmount,
  applyNumpadKey,
  formatBaht,
  parseAmountInput,
} from "@/lib/pos-utils";

interface QuickChargeTabProps {
  settings: ShopSettings;
  resetSignal: number;
  onConfirmPromptPay: (amount: number, note: string) => void;
  onOpenFullQr: (amount: number, note: string) => void;
  onOpenCash: (amount: number, note: string) => void;
  onOpenSettings: () => void;
}

const NUMPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "BACKSPACE"];

/**
 * Flea-market / storefront quick-charge screen:
 * - Zero daily totals, bill counts, or history exposed to customers.
 * - Instant 10..100 (step 10) quick-amount buttons + large scannable PromptPay QR.
 * - Toggle to custom numpad for any other amount.
 */
export function QuickChargeTab({
  settings,
  resetSignal,
  onConfirmPromptPay,
  onOpenFullQr,
  onOpenCash,
  onOpenSettings,
}: QuickChargeTabProps) {
  const [amountText, setAmountText] = useState("");
  const [inputMode, setInputMode] = useState<"quick" | "keypad">("quick");
  const [accumulateMode, setAccumulateMode] = useState(false);

  useEffect(() => {
    if (resetSignal > 0) {
      setAmountText("");
    }
  }, [resetSignal]);

  const amount = parseAmountInput(amountText);

  const triggerHaptic = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(8);
    }
  };

  const handleQuickButton = (value: number) => {
    triggerHaptic();
    const nextText = accumulateMode ? addQuickAmount(amountText, value) : String(value);
    setAmountText(nextText);

    if (settings.autoCheck.autoFullscreenOnQuickTap) {
      const nextAmt = parseAmountInput(nextText);
      if (nextAmt > 0) {
        onOpenFullQr(nextAmt, "");
      }
    }
  };

  const handleKey = (key: string) => {
    triggerHaptic();
    setAmountText((prev) => applyNumpadKey(prev, key));
  };

  const handleClear = () => {
    triggerHaptic();
    setAmountText("");
  };

  const handleManualConfirm = () => {
    if (amount <= 0) return;
    triggerHaptic();
    onConfirmPromptPay(amount, "");
    setAmountText("");
  };

  const displayString = amountText === "" ? "0" : amountText;

  return (
    <div className="flex flex-1 flex-col gap-2.5 px-3.5 pb-3 pt-2.5">
      {settings.isDefaultPromptPay && (
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-left text-[11px] text-amber-900 active:scale-[0.99]"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>เบอร์พร้อมเพย์ตัวอย่าง แตะเพื่อใส่เบอร์ร้าน</span>
          </span>
          <span className="shrink-0 font-bold text-amber-700 underline">ตั้งค่า</span>
        </button>
      )}

      {/* Storefront Hero Card: Large Scannable PromptPay QR + Clean Amount Only */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-card">
        <div className="flex items-stretch justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
            <div>
              <span className="text-xs font-semibold text-slate-400">ยอดชำระ</span>
              <div className="mt-1 flex items-baseline gap-1 overflow-hidden">
                <span className="text-2xl font-bold text-emerald-600">฿</span>
                <span
                  data-testid="charge-amount-display"
                  className={`tabular-nums truncate font-bold tracking-tight text-slate-900 ${
                    displayString.length > 6 ? "text-3xl" : "text-5xl"
                  }`}
                >
                  {displayString.includes(".")
                    ? `${formatBaht(Math.floor(amount))}.${displayString.split(".")[1] ?? ""}`
                    : formatBaht(amount)}
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {settings.autoCheck.enabled && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span>{amount > 0 ? "รอเงินเข้าอัตโนมัติ" : "พร้อมรับสแกน"}</span>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenFullQr(amount, "")}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>โชว์เต็มจอ</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={!amountText}
                  aria-label="ล้างยอด"
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-600 active:scale-95 disabled:opacity-35"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>ล้าง</span>
                </button>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <PromptPayQr
              promptPayId={settings.promptPayId}
              amount={amount}
              variant="market"
              onClick={() => onOpenFullQr(amount, "")}
            />
          </div>
        </div>
      </div>

      {/* Mode Switcher: Quick 10..100 vs Custom Keypad */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/80 p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setInputMode("quick")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              inputMode === "quick"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600"
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            <span>ยอดด่วน 10–100</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode("keypad")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              inputMode === "keypad"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>กดตัวเลขเอง</span>
          </button>
        </div>

        {inputMode === "quick" && (
          <button
            type="button"
            onClick={() => setAccumulateMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition active:scale-95 ${
              accumulateMode
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{accumulateMode ? "บวกสะสม: เปิด" : "บวกสะสม"}</span>
          </button>
        )}
      </div>

      {/* Quick 10..100 Grid (step 10) OR Custom Numpad */}
      {inputMode === "quick" ? (
        <div
          data-testid="quick-amounts-grid"
          className="grid flex-1 grid-cols-5 gap-2"
        >
          {settings.quickAmounts.map((val) => {
            const isSelected = !accumulateMode && amount === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => handleQuickButton(val)}
                className={`tabular-nums flex min-h-[68px] flex-col items-center justify-center rounded-2xl border text-xl font-bold shadow-sm transition active:scale-95 ${
                  isSelected
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                    : "border-slate-200/80 bg-white text-slate-900 active:bg-emerald-50"
                }`}
              >
                <span>{accumulateMode ? `+${val}` : val}</span>
                <span
                  className={`text-[10px] font-medium ${
                    isSelected ? "text-emerald-100" : "text-slate-400"
                  }`}
                >
                  บาท
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-3 gap-2">
          {NUMPAD_KEYS.map((key) => {
            const isBackspace = key === "BACKSPACE";
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleKey(key)}
                aria-label={isBackspace ? "ลบตัวเลข" : `ปุ่ม ${key}`}
                className={`tabular-nums flex min-h-[54px] items-center justify-center rounded-2xl text-2xl font-semibold shadow-sm transition active:scale-95 ${
                  isBackspace
                    ? "bg-slate-200/80 text-slate-700 active:bg-slate-300"
                    : "border border-slate-200/70 bg-white text-slate-900 active:bg-slate-100"
                }`}
              >
                {isBackspace ? <Delete className="h-6 w-6" /> : key}
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Action Bar: Fullscreen Show / Manual Confirm / Cash */}
      <div className="grid grid-cols-5 gap-2 pt-0.5">
        <button
          type="button"
          disabled={amount <= 0}
          onClick={handleManualConfirm}
          className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span className="truncate">
            {amount > 0 ? `รับเงินแล้ว ฿${formatBaht(amount)}` : "เลือกยอดเพื่อรับเงิน"}
          </span>
        </button>

        <button
          type="button"
          disabled={amount <= 0}
          onClick={() => onOpenCash(amount, "")}
          className="col-span-2 flex h-14 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 shadow-sm transition active:scale-[0.98] disabled:opacity-40"
        >
          <Banknote className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>เงินสด</span>
        </button>
      </div>
    </div>
  );
}
