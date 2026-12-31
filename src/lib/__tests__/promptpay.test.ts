import { describe, expect, it } from "vitest";
import {
  computeCrc16Ccitt,
  formatPromptPayDisplay,
  generatePromptPayPayload,
  maskPromptPayDisplay,
  validatePromptPayId,
} from "../promptpay";

describe("PromptPay EMVCo QR generator", () => {
  it("computes standard CRC-16/CCITT-FALSE check value for 123456789", () => {
    expect(computeCrc16Ccitt("123456789")).toBe("29B1");
  });

  it("validates 10-digit mobile, 13-digit tax ID, and 15-digit e-wallet", () => {
    expect(validatePromptPayId("081-234-5678")).toEqual({
      valid: true,
      normalized: "0812345678",
      type: "mobile",
    });
    expect(validatePromptPayId("66812345678")).toEqual({
      valid: true,
      normalized: "0812345678",
      type: "mobile",
    });
    expect(validatePromptPayId("1-1007-01234-56-7")).toEqual({
      valid: true,
      normalized: "1100701234567",
      type: "tax_id",
    });
    expect(validatePromptPayId("123456789012345")).toEqual({
      valid: true,
      normalized: "123456789012345",
      type: "ewallet",
    });
    expect(validatePromptPayId("12345").valid).toBe(false);
  });

  it("generates a valid static EMVCo PromptPay payload for mobile without amount", () => {
    const payload = generatePromptPayPayload("0812345678");
    expect(payload.startsWith("000201010211")).toBe(true);
    expect(payload).toContain("29370016A00000067701011101130066812345678");
    expect(payload).toContain("5303764");
    expect(payload).toContain("5802TH");
    expect(payload).not.toContain("540");

    const withoutCrc = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(computeCrc16Ccitt(withoutCrc)).toBe(crc);
  });

  it("generates a valid dynamic EMVCo PromptPay payload with exact amount", () => {
    const payload = generatePromptPayPayload("081-234-5678", 150.5);
    expect(payload.startsWith("000201010212")).toBe(true);
    expect(payload).toContain("5406150.50");
    expect(payload).toContain("5802TH");

    const withoutCrc = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(computeCrc16Ccitt(withoutCrc)).toBe(crc);
  });

  it("generates tag 02 for 13-digit national/tax ID", () => {
    const payload = generatePromptPayPayload("1234567890123", 500);
    expect(payload).toContain("29370016A00000067701011102131234567890123");
    expect(payload).toContain("5406500.00");
  });

  it("formats and masks PromptPay IDs cleanly", () => {
    expect(formatPromptPayDisplay("0812345678")).toBe("081-234-5678");
    expect(maskPromptPayDisplay("0812345678")).toBe("081-XXX-5678");
  });
});
