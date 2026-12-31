"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import {
  generatePromptPayPayload,
  maskPromptPayDisplay,
  validatePromptPayId,
} from "@/lib/promptpay";
import { formatBaht } from "@/lib/pos-utils";

interface PromptPayQrProps {
  promptPayId: string;
  amount: number;
  shopName?: string;
  accountName?: string;
  variant?: "compact" | "market" | "full";
  onClick?: () => void;
}

export function PromptPayQr({
  promptPayId,
  amount,
  shopName,
  accountName,
  variant = "compact",
  onClick,
}: PromptPayQrProps) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let active = true;
    const validation = validatePromptPayId(promptPayId);
    if (!validation.valid) {
      setDataUrl("");
      setError(validation.error ?? "หมายเลขพร้อมเพย์ไม่ถูกต้อง");
      return;
    }

    try {
      const payload = generatePromptPayPayload(promptPayId, amount > 0 ? amount : undefined);
      const qrWidth = variant === "full" ? 480 : variant === "market" ? 320 : 240;
      QRCode.toDataURL(payload, {
        width: qrWidth,
        margin: 1,
        errorCorrectionLevel: "M",
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      })
        .then((url) => {
          if (active) {
            setDataUrl(url);
            setError("");
          }
        })
        .catch(() => {
          if (active) {
            setError("ไม่สามารถสร้าง QR ได้");
          }
        });
    } catch (e) {
      setDataUrl("");
      setError(e instanceof Error ? e.message : "ไม่สามารถสร้าง QR ได้");
    }

    return () => {
      active = false;
    };
  }, [promptPayId, amount, variant]);

  if (variant === "compact" || variant === "market") {
    const sizeClass = variant === "market" ? "h-[152px] w-[152px]" : "h-[116px] w-[116px]";
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="ขยาย QR PromptPay ให้ลูกค้าสแกน"
        className="group relative flex flex-col items-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft transition active:scale-[0.98]"
      >
        <div className="flex w-full items-center justify-center bg-[#113566] px-2 py-1">
          <span className="text-[10px] font-semibold tracking-wide text-white">
            THAI QR • PROMPTPAY
          </span>
        </div>
        <div className={`flex ${sizeClass} items-center justify-center bg-white p-1.5`}>
          {error ? (
            <div className="flex flex-col items-center text-center text-[10px] text-rose-500">
              <QrCode className="mb-1 h-6 w-6 opacity-50" />
              <span>ตั้งค่าพร้อมเพย์</span>
            </div>
          ) : dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt="PromptPay QR Code"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="h-28 w-28 animate-pulse rounded-lg bg-slate-100" />
          )}
        </div>
        <div className="w-full border-t border-slate-100 bg-slate-50 px-2 py-1 text-center text-[10px] font-semibold text-slate-600 group-hover:text-emerald-700">
          แตะขยายเต็มจอ
        </div>
      </button>
    );
  }

  return (
    <div className="w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
      <div className="bg-[#113566] px-5 py-3.5 text-center text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-200">
          THAI QR PAYMENT
        </p>
        <p className="mt-0.5 text-base font-bold">สแกนชำระเงินผ่านพร้อมเพย์</p>
      </div>

      <div className="flex flex-col items-center px-5 py-5">
        {amount > 0 ? (
          <div className="mb-3 rounded-2xl bg-emerald-50 px-6 py-2.5 text-center">
            <p className="text-xs font-semibold text-emerald-700">ยอดชำระ</p>
            <p className="tabular-nums text-4xl font-bold text-emerald-700">
              ฿{formatBaht(amount, { showDecimals: amount % 1 !== 0 })}
            </p>
          </div>
        ) : (
          <div className="mb-3 rounded-xl bg-slate-100 px-4 py-1.5 text-xs font-medium text-slate-600">
            ลูกค้ากรอกยอดเองได้
          </div>
        )}

        <div className="relative flex h-[256px] w-[256px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-2.5 shadow-inner">
          {error ? (
            <div className="p-4 text-center text-sm text-rose-600">{error}</div>
          ) : dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt="PromptPay QR Code"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="h-48 w-48 animate-pulse rounded-xl bg-slate-100" />
          )}
        </div>

        <div className="mt-4 flex flex-col items-center text-center">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-192.png"
              alt={shopName || "Somnamkam Shop"}
              className="h-6 w-6 rounded-md object-cover"
            />
            {shopName && <p className="text-base font-bold text-slate-900">{shopName}</p>}
          </div>
          {accountName && <p className="mt-0.5 text-xs text-slate-500">{accountName}</p>}
          <p className="mt-1 tabular-nums text-xs font-medium text-slate-400">
            พร้อมเพย์: {maskPromptPayDisplay(promptPayId)}
          </p>
        </div>
      </div>
    </div>
  );
}
