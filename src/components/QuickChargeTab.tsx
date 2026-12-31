"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Delete,
  Maximize2,
  MessageSquarePlus,
  RotateCcw,
  Volume2,
} from "lucide-react";
import type { Order, ShopSettings } from "@/types/pos";
import { PromptPayQr } from "./PromptPayQr";
import {
  addQuickAmount,
  applyNumpadKey,
  formatBaht,
  formatTimeTH,
  parseAmountInput,
} from "@/lib/pos-utils";
import { buildPaymentSpeechText } from "@/lib/voice";

interface QuickChargeTabProps {
  settings: ShopSettings;
  latestOrder: Order | null;
  resetSignal: number;
  onConfirmPromptPay: (amount: number, note: string) => void;
  onOpenFullQr: (amount: number, note: string) => void;
  onOpenCash: (amount: number, note: string) => void;
  onReplayVoice: (amount: number) => void;
  onOpenSettings: () => void;
}

const NUMPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "BACKSPACE"];

export function QuickChargeTab({
  settings,
  latestOrder,
  resetSignal,
  onConfirmPromptPay,
  onOpenFullQr,
  onOpenCash,
  onReplayVoice,
  onOpenSettings,
}: QuickChargeTabProps) {
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    if (resetSignal > 0) {
      setAmountText("");
      setNote("");
      setShowNote(false);
    }
  }, [resetSignal]);

  const amount = parseAmountInput(amountText);

  const triggerHaptic = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(8);
    }
  };

  const handleKey = (key: string) => {
    triggerHaptic();
    setAmountText((prev) => applyNumpadKey(prev, key));
  };

  const handleQuickAdd = (delta: number) => {
    triggerHaptic();
    setAmountText((prev) => addQuickAmount(prev, delta));
  };

  const handleClear = () => {
    triggerHaptic();
    setAmountText("");
    setNote("");
    setShowNote(false);
  };

  const handleConfirmNow = () => {
    if (amount <= 0) return;
    triggerHaptic();
    onConfirmPromptPay(amount, note.trim());
    setAmountText("");
    setNote("");
    setShowNote(false);
  };

  const displayString = amountText === "" ? "0" : amountText;

  return (
    <div className="flex flex-1 flex-col gap-2.5 px-3.5 pb-3 pt-2.5">
      {settings.isDefaultPromptPay && (
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs text-amber-900 active:scale-[0.99]"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>กำลังใช้เบอร์พร้อมเพย์ตัวอย่าง แตะเพื่อใส่เบอร์ร้านจริง</span>
          </span>
          <span className="shrink-0 font-bold text-amber-700 underline">ตั้งค่า</span>
        </button>
      )}

      {/* Hero Card: Amount Display + Live PromptPay QR side-by-side */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-card">
        <div className="flex items-stretch justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  ยอดรับชำระ (บาท)
                </span>
                <button
                  type="button"
                  onClick={() => setShowNote((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
                    showNote || note
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>โน้ต</span>
                </button>
              </div>

              <div className="mt-1.5 flex items-baseline gap-1 overflow-hidden">
                <span className="text-2xl font-bold text-emerald-600">฿</span>
                <span
                  data-testid="charge-amount-display"
                  className={`tabular-nums truncate font-bold tracking-tight text-slate-900 ${
                    displayString.length > 7 ? "text-3xl" : "text-4xl"
                  }`}
                >
                  {displayString.includes(".")
                    ? `${formatBaht(Math.floor(amount))}.${displayString.split(".")[1] ?? ""}`
                    : formatBaht(amount)}
                </span>
              </div>
            </div>

            <div className="mt-2 space-y-1.5">
              {amount > 0 ? (
                <div className="inline-flex max-w-full items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="truncate">
                    {buildPaymentSpeechText(amount, settings.voice.template)}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  กดตัวเลขด้านล่าง QR จะอัปเดตยอดให้อัตโนมัติ
                </p>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenFullQr(amount, note.trim())}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 active:scale-95"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>ขยาย QR</span>
                </button>
                <button
                  type="button"
                  disabled={amount <= 0}
                  onClick={() => onOpenCash(amount, note.trim())}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 active:scale-95 disabled:opacity-40"
                >
                  <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                  <span>เงินสด</span>
                </button>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <PromptPayQr
              promptPayId={settings.promptPayId}
              amount={amount}
              variant="compact"
              onClick={() => onOpenFullQr(amount, note.trim())}
            />
          </div>
        </div>

        {showNote && (
          <div className="mt-2.5 border-t border-slate-100 pt-2.5">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="บันทึกช่วยจำ เช่น กาแฟเย็น 2 แก้ว / โต๊ะ 4"
              maxLength={80}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>
        )}
      </div>

      {/* Quick preset amount pills + clear */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {settings.quickAmounts.map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => handleQuickAdd(val)}
            className="tabular-nums shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm active:scale-95"
          >
            +{val}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleKey("00")}
          disabled={amount <= 0}
          className="tabular-nums shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm active:scale-95 disabled:opacity-40"
        >
          00
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={!amountText && !note}
          className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>ล้าง</span>
        </button>
      </div>

      {/* Primary Confirm Payment + Voice Alert CTA */}
      <button
        type="button"
        disabled={amount <= 0}
        onClick={handleConfirmNow}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-base font-bold text-white shadow-lg shadow-emerald-600/25 transition active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
      >
        <CheckCircle2 className="h-5 w-5" />
        <span>
          {amount > 0
            ? `รับเงินแล้ว ฿${formatBaht(amount)} (แจ้งเสียง)`
            : "กรอกจำนวนเงินเพื่อรับชำระ"}
        </span>
      </button>

      {/* Ergonomic Mobile Numpad */}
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

      {/* Latest Payment Voice Replay Strip */}
      {latestOrder && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-emerald-800">
              รับล่าสุด ฿{formatBaht(latestOrder.total)}
            </span>
            <span className="ml-2 text-emerald-700/80">
              {latestOrder.paymentMethod === "promptpay" ? "PromptPay" : "เงินสด"} •{" "}
              {formatTimeTH(latestOrder.createdAt)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onReplayVoice(latestOrder.total)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 py-1 font-semibold text-emerald-700 shadow-sm active:scale-95"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>พูดซ้ำ</span>
          </button>
        </div>
      )}
    </div>
  );
}
