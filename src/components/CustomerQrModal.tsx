"use client";

import { Banknote, CheckCircle2, Volume2, X } from "lucide-react";
import type { OrderItem, ShopSettings } from "@/types/pos";
import { PromptPayQr } from "./PromptPayQr";
import { formatBaht } from "@/lib/pos-utils";
import { buildPaymentSpeechText } from "@/lib/voice";

interface CustomerQrModalProps {
  open: boolean;
  amount: number;
  items?: OrderItem[];
  note?: string;
  settings: ShopSettings;
  onClose: () => void;
  onConfirmPaid: () => void;
  onSwitchToCash?: () => void;
  onTestVoice: (amount: number) => void;
}

export function CustomerQrModal({
  open,
  amount,
  items,
  note,
  settings,
  onClose,
  onConfirmPaid,
  onSwitchToCash,
  onTestVoice,
}: CustomerQrModalProps) {
  if (!open) return null;

  const speechPreview = amount > 0 ? buildPaymentSpeechText(amount, settings.voice.template) : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="หน้าจอสแกน QR PromptPay"
    >
      <div className="safe-pb flex max-h-[95dvh] w-full max-w-[460px] flex-col overflow-y-auto rounded-t-3xl bg-slate-50 p-4 shadow-2xl sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">สแกนเพื่อชำระเงิน</h2>
            <p className="text-xs text-slate-500">หันหน้าจอให้ลูกค้าสแกนผ่านแอปธนาคาร</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง QR"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <PromptPayQr
          promptPayId={settings.promptPayId}
          amount={amount}
          shopName={settings.shopName}
          accountName={settings.promptPayName}
          variant="full"
        />

        {items && items.length > 0 && (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
            <p className="mb-1 font-semibold text-slate-700">รายการสินค้า ({items.length})</p>
            <div className="max-h-24 space-y-1 overflow-y-auto text-slate-600">
              {items.map((item, idx) => (
                <div key={`${item.name}-${idx}`} className="flex justify-between">
                  <span className="truncate pr-2">
                    {item.name} ×{item.quantity}
                  </span>
                  <span className="tabular-nums font-medium">฿{formatBaht(item.subtotal)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {note && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-center text-xs text-amber-800">
            หมายเหตุ: {note}
          </p>
        )}

        {amount > 0 && settings.voice.enabled && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-emerald-50/80 px-3.5 py-2 text-xs text-emerald-800">
            <div className="flex min-w-0 items-center gap-2">
              <Volume2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate">&ldquo;{speechPreview}&rdquo;</span>
            </div>
            <button
              type="button"
              onClick={() => onTestVoice(amount)}
              className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-semibold text-emerald-700 shadow-sm active:scale-95"
            >
              ลองฟัง
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={amount <= 0}
            onClick={onConfirmPaid}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-md shadow-emerald-600/20 transition active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>
              {amount > 0
                ? `ยืนยันรับเงินแล้ว ฿${formatBaht(amount)}`
                : "กรุณาระบุยอดเงินก่อนยืนยัน"}
            </span>
          </button>

          {onSwitchToCash && amount > 0 && (
            <button
              type="button"
              onClick={onSwitchToCash}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 active:scale-[0.98]"
            >
              <Banknote className="h-4 w-4 text-emerald-600" />
              <span>เปลี่ยนเป็นรับเงินสด</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
