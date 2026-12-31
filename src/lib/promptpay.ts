/**
 * EMVCo Merchant-Presented QR Code generator for Thai PromptPay (BOT standard).
 * Supports:
 * - 10-digit Thai mobile number (e.g. 0812345678 -> 0066812345678, tag 01)
 * - 13-digit National ID / Tax ID (tag 02)
 * - 15-digit E-Wallet ID (tag 03)
 */

export type PromptPayIdType = "mobile" | "tax_id" | "ewallet";

export interface PromptPayValidationResult {
  valid: boolean;
  normalized: string;
  type: PromptPayIdType | null;
  error?: string;
}

const AID_PROMPTPAY = "A000000677010111";

function formatTlv(tag: string, value: string): string {
  const length = value.length.toString().padStart(2, "0");
  return `${tag}${length}${value}`;
}

export function sanitizePromptPayId(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function validatePromptPayId(raw: string): PromptPayValidationResult {
  const digits = sanitizePromptPayId(raw);

  if (!digits) {
    return {
      valid: false,
      normalized: "",
      type: null,
      error: "กรุณากรอกเบอร์พร้อมเพย์หรือเลขประจำตัว 13 หลัก",
    };
  }

  if (digits.length === 10 && digits.startsWith("0")) {
    return { valid: true, normalized: digits, type: "mobile" };
  }

  if (digits.length === 11 && digits.startsWith("66")) {
    return { valid: true, normalized: `0${digits.slice(2)}`, type: "mobile" };
  }

  if (digits.length === 13) {
    return { valid: true, normalized: digits, type: "tax_id" };
  }

  if (digits.length === 15) {
    return { valid: true, normalized: digits, type: "ewallet" };
  }

  return {
    valid: false,
    normalized: digits,
    type: null,
    error: "รองรับเบอร์มือถือ 10 หลัก, เลขบัตรประชาชน/ผู้เสียภาษี 13 หลัก หรือ E-Wallet 15 หลัก",
  };
}

/**
 * CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF, no reflection, xorOut 0x0000)
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function generatePromptPayPayload(target: string, amount?: number): string {
  const validation = validatePromptPayId(target);
  if (!validation.valid || !validation.type) {
    throw new Error(validation.error ?? "Invalid PromptPay ID");
  }

  let targetSubTag: string;
  let formattedTarget: string;

  if (validation.type === "mobile") {
    targetSubTag = "01";
    formattedTarget = `0066${validation.normalized.slice(1)}`;
  } else if (validation.type === "tax_id") {
    targetSubTag = "02";
    formattedTarget = validation.normalized;
  } else {
    targetSubTag = "03";
    formattedTarget = validation.normalized;
  }

  const merchantAccountInfo = [
    formatTlv("00", AID_PROMPTPAY),
    formatTlv(targetSubTag, formattedTarget),
  ].join("");

  const hasAmount = typeof amount === "number" && Number.isFinite(amount) && amount > 0;
  const roundedAmount = hasAmount ? Math.round(amount * 100) / 100 : 0;

  if (hasAmount && roundedAmount > 99999999.99) {
    throw new Error("ยอดเงินเกินขีดจำกัดของ PromptPay QR");
  }

  const segments: string[] = [
    formatTlv("00", "01"), // Payload Format Indicator
    formatTlv("01", hasAmount ? "12" : "11"), // 11 = Static, 12 = Dynamic
    formatTlv("29", merchantAccountInfo), // Merchant Account Info (PromptPay)
    formatTlv("53", "764"), // Transaction Currency: THB (ISO 4217)
  ];

  if (hasAmount) {
    segments.push(formatTlv("54", roundedAmount.toFixed(2)));
  }

  segments.push(formatTlv("58", "TH")); // Country Code

  const payloadWithoutCrc = `${segments.join("")}6304`;
  const crc = computeCrc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}

export function formatPromptPayDisplay(raw: string): string {
  const digits = sanitizePromptPayId(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 13) {
    return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
  }
  return digits;
}

export function maskPromptPayDisplay(raw: string): string {
  const digits = sanitizePromptPayId(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-XXX-${digits.slice(6)}`;
  }
  if (digits.length === 13) {
    return `X-XXXX-XXXXX-${digits.slice(10, 12)}-${digits.slice(12)}`;
  }
  return digits;
}
