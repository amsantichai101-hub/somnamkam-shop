"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  Settings,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import type { PosPersistedState, ShopSettings } from "@/types/pos";
import { formatPromptPayDisplay, validatePromptPayId } from "@/lib/promptpay";
import { buildPaymentSpeechText } from "@/lib/voice";
import { generateWebhookToken } from "@/lib/store";

interface SettingsModalProps {
  open: boolean;
  settings: ShopSettings;
  fullState: PosPersistedState;
  onClose: () => void;
  onSaveSettings: (next: ShopSettings) => void;
  onTestVoice: (amount: number, voiceOverride: ShopSettings["voice"]) => void;
  onSimulateAutoWebhook: (token: string, amount: number) => Promise<void>;
  onImportState: (next: PosPersistedState) => void;
}

const VOICE_TEMPLATES = [
  "ได้รับเงินจำนวน {amount} แล้วค่ะ",
  "รับเงินเข้า {amount} เรียบร้อยแล้วครับ",
  "เงินเข้า {amount}",
];

export function SettingsModal({
  open,
  settings,
  fullState,
  onClose,
  onSaveSettings,
  onTestVoice,
  onSimulateAutoWebhook,
  onImportState,
}: SettingsModalProps) {
  const [shopName, setShopName] = useState(settings.shopName);
  const [branchName, setBranchName] = useState(settings.branchName);
  const [promptPayId, setPromptPayId] = useState(settings.promptPayId);
  const [promptPayName, setPromptPayName] = useState(settings.promptPayName);

  const [voiceEnabled, setVoiceEnabled] = useState(settings.voice.enabled);
  const [chimeEnabled, setChimeEnabled] = useState(settings.voice.chimeEnabled);
  const [rate, setRate] = useState(settings.voice.rate);
  const [template, setTemplate] = useState(settings.voice.template);

  const [autoEnabled, setAutoEnabled] = useState(settings.autoCheck.enabled);
  const [webhookToken, setWebhookToken] = useState(settings.autoCheck.webhookToken);
  const [autoFullscreen, setAutoFullscreen] = useState(
    settings.autoCheck.autoFullscreenOnQuickTap,
  );
  const [simulating, setSimulating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string>("");

  const [importStatus, setImportStatus] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setShopName(settings.shopName);
      setBranchName(settings.branchName);
      setPromptPayId(settings.promptPayId);
      setPromptPayName(settings.promptPayName);
      setVoiceEnabled(settings.voice.enabled);
      setChimeEnabled(settings.voice.chimeEnabled);
      setRate(settings.voice.rate);
      setTemplate(settings.voice.template);
      setAutoEnabled(settings.autoCheck.enabled);
      setWebhookToken(settings.autoCheck.webhookToken);
      setAutoFullscreen(settings.autoCheck.autoFullscreenOnQuickTap);
      setImportStatus("");
      setCopiedKey("");
    }
  }, [open, settings]);

  if (!open) return null;

  const ppValidation = validatePromptPayId(promptPayId);
  const previewVoiceSettings: ShopSettings["voice"] = {
    enabled: voiceEnabled,
    chimeEnabled,
    rate,
    pitch: 1.0,
    template,
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-app.vercel.app";
  const webhookUrl = `${origin}/api/payments/webhook`;
  const macroDroidPayload = JSON.stringify({
    rawText: "[not_body]",
    app: "[not_app_name]",
    token: webhookToken,
  });

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ppValidation.valid) return;

    onSaveSettings({
      ...settings,
      shopName: shopName.trim() || "Somnamkam Shop",
      branchName: branchName.trim() || "สาขาหลัก",
      promptPayId: ppValidation.normalized,
      promptPayName: promptPayName.trim() || shopName.trim() || "Somnamkam Shop",
      isDefaultPromptPay:
        ppValidation.normalized === "0812345678" && settings.isDefaultPromptPay,
      voice: previewVoiceSettings,
      autoCheck: {
        enabled: autoEnabled,
        webhookToken: webhookToken.trim() || generateWebhookToken(),
        autoFullscreenOnQuickTap: autoFullscreen,
      },
    });
    onClose();
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `somnamkam-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PosPersistedState;
      if (!parsed || !parsed.settings || !Array.isArray(parsed.products)) {
        setImportStatus("ไฟล์สำรองข้อมูลไม่ถูกต้อง");
        return;
      }
      onImportState(parsed);
      setImportStatus("นำเข้าข้อมูลเรียบร้อยแล้ว");
    } catch {
      setImportStatus("อ่านไฟล์ JSON ไม่สำเร็จ");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าร้านและเสียงแจ้งเตือน"
    >
      <form
        onSubmit={handleSave}
        className="safe-pb flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-y-auto rounded-t-3xl bg-slate-50 p-4 shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">ตั้งค่าร้าน & เช็คยอดอัตโนมัติ</h2>
              <p className="text-xs text-slate-500">PromptPay, เช็คเงินเข้าออโต้, เสียงพูด</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดการตั้งค่า"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* PromptPay Section */}
        <section className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
            <QrCode className="h-4 w-4 text-[#113566]" />
            <span>บัญชีรับเงิน PromptPay</span>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                เบอร์มือถือ (10 หลัก) หรือ เลขผู้เสียภาษี/บัตร ปชช. (13 หลัก)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={promptPayId}
                onChange={(e) => setPromptPayId(e.target.value)}
                placeholder="0812345678"
                className={`tabular-nums h-11 w-full rounded-xl border px-3.5 text-sm font-semibold outline-none ${
                  ppValidation.valid
                    ? "border-slate-200 bg-slate-50 focus:border-emerald-500 focus:bg-white"
                    : "border-rose-300 bg-rose-50 text-rose-800"
                }`}
              />
              {ppValidation.valid ? (
                <p className="mt-1 text-[11px] text-emerald-700">
                  รูปแบบถูกต้อง: {formatPromptPayDisplay(ppValidation.normalized)}
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-rose-600">{ppValidation.error}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  ชื่อร้าน
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  ชื่อบัญชีใต้ QR
                </label>
                <input
                  type="text"
                  value={promptPayName}
                  onChange={(e) => setPromptPayName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Auto-Check Bank Notification Section */}
        <section className="mb-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
              <Radio className="h-4 w-4 text-emerald-600" />
              <span>เช็คเงินเข้าอัตโนมัติ (ไม่ต้องกดเอง)</span>
            </div>
            <button
              type="button"
              disabled={simulating || !webhookToken.trim()}
              onClick={async () => {
                setSimulating(true);
                try {
                  await onSimulateAutoWebhook(webhookToken.trim(), 60);
                } finally {
                  setSimulating(false);
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-sm active:scale-95 disabled:opacity-50"
            >
              <Send className="h-3 w-3" />
              <span>{simulating ? "กำลังส่ง..." : "ทดสอบเงินเข้า ฿60"}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>เปิดรับยอดอัตโนมัติและพูดแจ้งเสียงทันที</span>
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => setAutoEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>แตะยอดด่วน 10–100 แล้วขยาย QR เต็มจอทันที</span>
              <input
                type="checkbox"
                checked={autoFullscreen}
                onChange={(e) => setAutoFullscreen(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600">
              <p className="font-bold text-slate-800">
                วิธีเชื่อมแจ้งเตือนธนาคารจริง (ฟรี บน Android ผ่าน MacroDroid):
              </p>
              <ol className="mt-1 list-decimal space-y-1 pl-4">
                <li>ตั้ง Trigger: รับ Notification จาก K PLUS / SCB / Krungthai</li>
                <li>ตั้ง Action: HTTP Request แบบ POST ไปยัง Webhook URL ด้านล่าง</li>
                <li>ใส่ JSON Body ด้านล่าง ระบบจะอ่านยอดเงินภาษาไทยและพูดแจ้งอัตโนมัติ</li>
              </ol>

              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  <span className="truncate font-mono text-[10px] text-slate-700">
                    {webhookUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("url", webhookUrl)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedKey === "url" ? "คัดลอกแล้ว" : "คัดลอก URL"}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  <span className="truncate font-mono text-[10px] text-slate-700">
                    {macroDroidPayload}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("body", macroDroidPayload)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedKey === "body" ? "คัดลอกแล้ว" : "คัดลอก JSON"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={webhookToken}
                    onChange={(e) => setWebhookToken(e.target.value)}
                    aria-label="Webhook Channel Token"
                    className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] text-slate-700 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setWebhookToken(generateWebhookToken())}
                    aria-label="สุ่ม Token ใหม่"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-600"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>สุ่มใหม่</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Voice Alert Section */}
        <section className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Volume2 className="h-4 w-4 text-emerald-600" />
              <span>เสียงแจ้งเตือนรับเงิน (ภาษาไทย)</span>
            </div>
            <button
              type="button"
              onClick={() => onTestVoice(150.5, { ...previewVoiceSettings, enabled: true })}
              className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 active:scale-95"
            >
              ทดสอบเสียง ฿150.50
            </button>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>เปิดเสียงพูดแจ้งยอดรับเงิน</span>
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => setVoiceEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>เล่นเสียงติ๊งหน่องก่อนพูด</span>
              <input
                type="checkbox"
                checked={chimeEnabled}
                onChange={(e) => setChimeEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-600">
                <span>ความเร็วเสียงพูด</span>
                <span className="tabular-nums font-bold">{rate.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.1"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                รูปแบบประโยคแจ้งเตือน (ใช้ {"{amount}"} แทนยอดเงิน)
              </label>
              <input
                type="text"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {VOICE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setTemplate(tpl)}
                    className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    {tpl.replace("{amount}", "...")}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                ตัวอย่าง: &ldquo;{buildPaymentSpeechText(150.5, template)}&rdquo;
              </p>
            </div>
          </div>
        </section>

        {/* Backup */}
        <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="mb-2 text-xs font-bold text-slate-800">สำรองข้อมูลในเครื่อง</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 active:scale-95"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>สำรองไฟล์ JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 active:scale-95"
            >
              <Upload className="h-3.5 w-3.5 text-sky-600" />
              <span>นำเข้าไฟล์ JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
          {importStatus && (
            <p className="mt-2 text-xs font-medium text-emerald-700">{importStatus}</p>
          )}
        </section>

        <button
          type="submit"
          disabled={!ppValidation.valid}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 active:scale-[0.98] disabled:bg-slate-300"
        >
          <Check className="h-4 w-4" />
          <span>บันทึกการตั้งค่า</span>
        </button>
      </form>
    </div>
  );
}
