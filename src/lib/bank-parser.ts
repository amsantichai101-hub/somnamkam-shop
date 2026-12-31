export interface ParsedBankNotification {
  amount: number;
  bank: string;
  rawText: string;
}

const INCOMING_KEYWORDS = [
  "ได้รับเงิน",
  "เงินเข้า",
  "รับโอน",
  "รับเงิน",
  "โอนเข้า",
  "ยอดเข้า",
  "พร้อมเพย์เข้า",
  "received",
  "credited",
  "deposit",
];

const OUTGOING_KEYWORDS = [
  "โอนเงินออก",
  "โอนออก",
  "จ่ายเงิน",
  "ชำระเงิน",
  "หักบัญชี",
  "ถอนเงิน",
  "ตัดบัญชี",
  "paid",
  "debited",
  "withdrawn",
  "sent to",
];

function detectBankName(rawText: string, senderApp?: string): string {
  const combined = `${senderApp ?? ""} ${rawText}`.toLowerCase();

  if (combined.includes("kplus") || combined.includes("k plus") || combined.includes("กสิกร") || combined.includes("kasikorn")) {
    return "K PLUS";
  }
  if (combined.includes("scb") || combined.includes("แม่มณี") || combined.includes("ไทยพาณิชย์")) {
    return "SCB";
  }
  if (combined.includes("krungthai") || combined.includes("ktb") || combined.includes("กรุงไทย") || combined.includes("เป๋าตัง") || combined.includes("ถุงเงิน")) {
    return "Krungthai";
  }
  if (combined.includes("bualuang") || combined.includes("กรุงเทพ") || combined.includes("bbl")) {
    return "Bangkok Bank";
  }
  if (combined.includes("mymo") || combined.includes("ออมสิน") || combined.includes("gsb")) {
    return "GSB MyMo";
  }
  if (combined.includes("ttb") || combined.includes("ทหารไทย")) {
    return "ttb";
  }
  if (combined.includes("krungsri") || combined.includes("กรุงศรี") || combined.includes("kma")) {
    return "Krungsri";
  }
  if (combined.includes("truemoney") || combined.includes("ทรูมันนี่")) {
    return "TrueMoney";
  }
  if (combined.includes("line bk") || combined.includes("linebk")) {
    return "LINE BK";
  }
  return "ธนาคาร";
}

/**
 * Parses incoming Thai bank push notification text (e.g. from MacroDroid / Tasker)
 * and extracts the received Baht amount while safely ignoring outgoing transfers.
 */
export function parseThaiBankNotification(
  rawText: string,
  senderApp?: string,
): ParsedBankNotification | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  const hasIncoming = INCOMING_KEYWORDS.some((kw) => lower.includes(kw));
  const hasOutgoing = OUTGOING_KEYWORDS.some((kw) => lower.includes(kw));

  // Reject outgoing notifications unless an explicit incoming credit keyword is present
  if (hasOutgoing && !hasIncoming) {
    return null;
  }

  // Require an incoming indicator or explicit '+' sign before currency amount
  const hasPlusPrefix = /(?:^|\s)\+\s*(?:฿|THB)?\s*\d/i.test(cleaned);
  if (!hasIncoming && !hasPlusPrefix) {
    return null;
  }

  // Match patterns in priority order:
  // 1) "1,250.50 บาท" / "60 บาท"
  // 2) "THB 1,250.50" / "฿1,250.50" / "+60.00"
  // 3) "จำนวน 60.00" / "เงินเข้า 60.00"
  const patterns: RegExp[] = [
    /(?:฿|THB)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(?:บาท|บ\.|THB)/i,
    /(?:฿|THB|\+)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/i,
    /(?:จำนวน|ได้รับเงิน|เงินเข้า|รับโอน|รับเงิน|โอนเข้า)[^\d]{0,20}(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/i,
  ];

  for (const pattern of patterns) {
    const match = cleaned.match(pattern);
    if (match) {
      const intPart = match[1].replaceAll(",", "");
      const decPart = match[2] ?? "";
      const num = Number(decPart ? `${intPart}.${decPart}` : intPart);
      if (Number.isFinite(num) && num > 0 && num <= 99999999.99) {
        return {
          amount: Math.round(num * 100) / 100,
          bank: detectBankName(cleaned, senderApp),
          rawText: cleaned.slice(0, 240),
        };
      }
    }
  }

  return null;
}
