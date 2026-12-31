import { describe, expect, it } from "vitest";
import { buildPaymentSpeechText, numberToThaiBahtWords } from "../voice";

describe("Thai Baht voice formatter", () => {
  it("converts whole Baht amounts including special Thai rules (สิบเอ็ด, ยี่สิบเอ็ด, ร้อยเอ็ด)", () => {
    expect(numberToThaiBahtWords(0)).toBe("ศูนย์บาท");
    expect(numberToThaiBahtWords(1)).toBe("หนึ่งบาท");
    expect(numberToThaiBahtWords(10)).toBe("สิบบาท");
    expect(numberToThaiBahtWords(11)).toBe("สิบเอ็ดบาท");
    expect(numberToThaiBahtWords(20)).toBe("ยี่สิบบาท");
    expect(numberToThaiBahtWords(21)).toBe("ยี่สิบเอ็ดบาท");
    expect(numberToThaiBahtWords(101)).toBe("หนึ่งร้อยเอ็ดบาท");
    expect(numberToThaiBahtWords(150)).toBe("หนึ่งร้อยห้าสิบบาท");
    expect(numberToThaiBahtWords(1234)).toBe("หนึ่งพันสองร้อยสามสิบสี่บาท");
    expect(numberToThaiBahtWords(1000000)).toBe("หนึ่งล้านบาท");
  });

  it("handles satang accurately", () => {
    expect(numberToThaiBahtWords(150.5)).toBe("หนึ่งร้อยห้าสิบบาทห้าสิบสตางค์");
    expect(numberToThaiBahtWords(21.25)).toBe("ยี่สิบเอ็ดบาทยี่สิบห้าสตางค์");
    expect(numberToThaiBahtWords(0.75)).toBe("เจ็ดสิบห้าสตางค์");
  });

  it("builds full Thai speech announcement from template", () => {
    expect(buildPaymentSpeechText(150, "ได้รับเงินจำนวน {amount} แล้วค่ะ")).toBe(
      "ได้รับเงินจำนวน หนึ่งร้อยห้าสิบบาท แล้วค่ะ",
    );
    expect(buildPaymentSpeechText(45.5, "รับเงินเข้า {amount}")).toBe(
      "รับเงินเข้า สี่สิบห้าบาทห้าสิบสตางค์",
    );
  });
});
