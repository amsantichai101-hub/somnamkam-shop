import type { VoiceSettings } from "@/types/pos";

const THAI_DIGITS = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const THAI_POSITIONS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน", "ล้าน"];

function integerToThaiWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "";
  const intVal = Math.floor(n);
  if (intVal === 0) return THAI_DIGITS[0];

  if (intVal >= 1_000_000) {
    const millions = Math.floor(intVal / 1_000_000);
    const remainder = intVal % 1_000_000;
    const prefix = `${integerToThaiWords(millions)}ล้าน`;
    return remainder > 0 ? `${prefix}${integerToThaiWords(remainder)}` : prefix;
  }

  const str = String(intVal);
  const len = str.length;
  let result = "";

  for (let i = 0; i < len; i++) {
    const digit = Number(str[i]);
    const pos = len - i - 1;
    if (digit === 0) continue;

    if (pos === 0 && digit === 1 && len > 1) {
      result += "เอ็ด";
    } else if (pos === 1 && digit === 2) {
      result += "ยี่สิบ";
    } else if (pos === 1 && digit === 1) {
      result += "สิบ";
    } else {
      result += `${THAI_DIGITS[digit]}${THAI_POSITIONS[pos]}`;
    }
  }

  return result;
}

/**
 * Converts a Baht amount into natural spoken Thai words so every TTS engine
 * (iOS Safari, Android Chrome, Windows Edge) pronounces it accurately.
 */
export function numberToThaiBahtWords(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return "ศูนย์บาท";
  }

  const totalSatang = Math.round(amount * 100);
  const baht = Math.floor(totalSatang / 100);
  const satang = totalSatang % 100;

  if (baht === 0 && satang > 0) {
    return `${integerToThaiWords(satang)}สตางค์`;
  }

  const bahtText = `${integerToThaiWords(baht)}บาท`;
  if (satang === 0) {
    return bahtText;
  }

  return `${bahtText}${integerToThaiWords(satang)}สตางค์`;
}

export function buildPaymentSpeechText(amount: number, template?: string): string {
  const amountWords = numberToThaiBahtWords(amount);
  const tpl = template?.trim() || "ได้รับเงินจำนวน {amount} แล้วค่ะ";
  if (tpl.includes("{amount}")) {
    return tpl.replaceAll("{amount}", amountWords);
  }
  return `${tpl} ${amountWords}`;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio on mobile browsers (iOS Safari / Android Chrome) on first user tap.
 */
export function unlockAudio(): boolean {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume();
    }
    return Boolean(ctx);
  } catch {
    return false;
  }
}

/**
 * Plays a pleasant POS confirmation chime (C6 -> E6 -> G6) using Web Audio API.
 */
export function playPaymentChime(): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 1046.5, start: 0, dur: 0.16, gain: 0.22 }, // C6
      { freq: 1318.51, start: 0.11, dur: 0.18, gain: 0.24 }, // E6
      { freq: 1567.98, start: 0.22, dur: 0.32, gain: 0.26 }, // G6
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gainNode.gain.setValueAtTime(0.0001, now + note.start);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}

function selectThaiVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  if (!voices.length) return null;

  const exactLocal = voices.find(
    (v) => v.lang.toLowerCase() === "th-th" && v.localService,
  );
  if (exactLocal) return exactLocal;

  const exact = voices.find((v) => v.lang.toLowerCase() === "th-th");
  if (exact) return exact;

  const prefix = voices.find((v) => v.lang.toLowerCase().startsWith("th"));
  return prefix ?? null;
}

export interface AnnouncementResult {
  chimePlayed: boolean;
  speechQueued: boolean;
  text: string;
}

export function announcePayment(
  amount: number,
  settings: VoiceSettings,
): AnnouncementResult {
  const text = buildPaymentSpeechText(amount, settings.template);

  if (!settings.enabled) {
    return { chimePlayed: false, speechQueued: false, text };
  }

  const chimePlayed = settings.chimeEnabled ? playPaymentChime() : false;

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { chimePlayed, speechQueued: false, text };
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const speakNow = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "th-TH";
      utterance.rate = Math.min(1.4, Math.max(0.6, settings.rate || 1.0));
      utterance.pitch = Math.min(1.4, Math.max(0.7, settings.pitch || 1.0));
      utterance.volume = 1.0;

      const thaiVoice = selectThaiVoice(synth);
      if (thaiVoice) {
        utterance.voice = thaiVoice;
      }

      synth.speak(utterance);
    };

    if (chimePlayed) {
      window.setTimeout(speakNow, 340);
    } else {
      speakNow();
    }

    return { chimePlayed, speechQueued: true, text };
  } catch {
    return { chimePlayed, speechQueued: false, text };
  }
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}
