"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Package,
  QrCode,
  Receipt,
  Settings,
  ShoppingBag,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  Order,
  OrderItem,
  PaymentMethod,
  PosPersistedState,
  PosTab,
  Product,
  ShopSettings,
} from "@/types/pos";
import type { IncomingPaymentEvent } from "@/lib/payment-queue";
import { createDefaultState, loadPosState, savePosState } from "@/lib/store";
import { formatBaht, generateReceiptNo } from "@/lib/pos-utils";
import { announcePayment, unlockAudio } from "@/lib/voice";
import { QuickChargeTab } from "./QuickChargeTab";
import { CatalogTab } from "./CatalogTab";
import { OrdersTab } from "./OrdersTab";
import { ProductsTab } from "./ProductsTab";
import { ReportsTab } from "./ReportsTab";
import { CustomerQrModal } from "./CustomerQrModal";
import { CashCheckoutModal } from "./CashCheckoutModal";
import { SettingsModal } from "./SettingsModal";

interface PendingCheckout {
  amount: number;
  items: OrderItem[];
  note: string;
  source: "quick" | "catalog";
}

interface ToastBanner {
  id: number;
  title: string;
  subtitle: string;
}

interface PaidFlash {
  amount: number;
  subtitle: string;
}

const NAV_ITEMS: { id: PosTab; label: string; icon: typeof QrCode }[] = [
  { id: "charge", label: "รับเงิน", icon: QrCode },
  { id: "catalog", label: "ขายสินค้า", icon: ShoppingBag },
  { id: "orders", label: "ประวัติ", icon: Receipt },
  { id: "products", label: "สินค้า", icon: Package },
  { id: "reports", label: "รายงาน", icon: BarChart3 },
];

export function PosApp() {
  const [state, setState] = useState<PosPersistedState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<PosTab>("charge");

  const [qrCheckout, setQrCheckout] = useState<PendingCheckout | null>(null);
  const [cashCheckout, setCashCheckout] = useState<PendingCheckout | null>(null);
  const [quickResetSignal, setQuickResetSignal] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastBanner | null>(null);
  const [paidFlash, setPaidFlash] = useState<PaidFlash | null>(null);

  const processedEventIdsRef = useRef<Set<string>>(new Set());
  const lastPollSinceRef = useRef<string>(new Date(Date.now() - 5_000).toISOString());

  useEffect(() => {
    setState(loadPosState());
    setHydrated(true);

    // Support PWA shortcut ?tab=...
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as PosTab | null;
    if (tabParam && NAV_ITEMS.some((i) => i.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, []);

  useEffect(() => {
    if (hydrated) {
      savePosState(state);
    }
  }, [state, hydrated]);

  // Unlock mobile browser audio on the very first touch/click anywhere
  useEffect(() => {
    const handleFirstInteraction = () => {
      unlockAudio();
    };
    window.addEventListener("pointerdown", handleFirstInteraction, { once: true });
    return () => window.removeEventListener("pointerdown", handleFirstInteraction);
  }, []);

  const showToast = useCallback((title: string, subtitle: string) => {
    const id = Date.now();
    setToast({ id, title, subtitle });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3400);
  }, []);

  const triggerPaidFlash = useCallback((amount: number, subtitle: string) => {
    setPaidFlash({ amount, subtitle });
    window.setTimeout(() => {
      setPaidFlash(null);
    }, 2800);
  }, []);

  const recordOrder = useCallback(
    (params: {
      amount: number;
      items: OrderItem[];
      paymentMethod: PaymentMethod;
      note?: string;
      source: "quick" | "catalog" | "webhook";
      cashReceived?: number;
      changeAmount?: number;
      flashLabel?: string;
    }) => {
      const {
        amount,
        items,
        paymentMethod,
        note,
        source,
        cashReceived,
        changeAmount,
        flashLabel,
      } = params;
      if (amount <= 0) return;

      unlockAudio();
      const announcement = announcePayment(amount, state.settings.voice);

      setState((prev) => {
        const receiptNo = generateReceiptNo(prev.orders);
        const newOrder: Order = {
          id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          receiptNo,
          items,
          total: Math.round(amount * 100) / 100,
          paymentMethod,
          cashReceived,
          changeAmount,
          note: note || undefined,
          status: "completed",
          source,
          createdAt: new Date().toISOString(),
        };

        const nextProducts = prev.products.map((p) => {
          const soldQty = items
            .filter((i) => i.productId === p.id)
            .reduce((sum, i) => sum + i.quantity, 0);
          if (soldQty === 0) return p;
          return { ...p, stock: Math.max(0, p.stock - soldQty) };
        });

        return {
          ...prev,
          products: nextProducts,
          orders: [newOrder, ...prev.orders],
        };
      });

      triggerPaidFlash(
        amount,
        flashLabel ??
          (state.settings.voice.enabled
            ? announcement.text
            : paymentMethod === "promptpay"
              ? "รับชำระผ่านพร้อมเพย์เรียบร้อย"
              : "รับชำระเงินสดเรียบร้อย"),
      );
    },
    [state.settings.voice, triggerPaidFlash],
  );

  // Real-time automatic bank payment polling via Webhook Queue
  useEffect(() => {
    if (!hydrated) return;
    const { enabled, webhookToken } = state.settings.autoCheck;
    if (!enabled || !webhookToken || webhookToken.length < 6) return;

    let cancelled = false;

    const pollPending = async () => {
      if (cancelled || document.visibilityState === "hidden") return;
      try {
        const url = `/api/payments/pending?token=${encodeURIComponent(
          webhookToken,
        )}&since=${encodeURIComponent(lastPollSinceRef.current)}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;

        const data = (await res.json()) as {
          ok?: boolean;
          events?: IncomingPaymentEvent[];
          serverTime?: string;
        };

        if (data.events && data.events.length > 0) {
          for (const ev of data.events) {
            if (processedEventIdsRef.current.has(ev.id)) continue;
            processedEventIdsRef.current.add(ev.id);

            recordOrder({
              amount: ev.amount,
              items: [
                {
                  productId: null,
                  name: `เงินเข้าอัตโนมัติ (${ev.bank})`,
                  unitPrice: ev.amount,
                  quantity: 1,
                  subtotal: ev.amount,
                },
              ],
              paymentMethod: "promptpay",
              note: ev.reference || ev.bank,
              source: "webhook",
              flashLabel: `เงินเข้าอัตโนมัติ • ${ev.bank}`,
            });

            setQrCheckout(null);
            setQuickResetSignal((n) => n + 1);
          }
        }

        if (data.serverTime) {
          const safeOverlap = new Date(
            new Date(data.serverTime).getTime() - 2000,
          ).toISOString();
          lastPollSinceRef.current = safeOverlap;
        }
      } catch {
        // Ignore transient network drops at outdoor markets
      }
    };

    const timer = window.setInterval(() => {
      void pollPending();
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hydrated, state.settings.autoCheck, recordOrder]);

  const handleQuickPromptPay = (amount: number, note: string) => {
    recordOrder({
      amount,
      items: [
        {
          productId: null,
          name: note || "รับชำระหน้าร้าน",
          unitPrice: amount,
          quantity: 1,
          subtotal: amount,
        },
      ],
      paymentMethod: "promptpay",
      note,
      source: "quick",
    });
  };

  const handleOpenQuickQr = (amount: number, note: string) => {
    setQrCheckout({
      amount,
      items:
        amount > 0
          ? [
              {
                productId: null,
                name: note || "รับชำระหน้าร้าน",
                unitPrice: amount,
                quantity: 1,
                subtotal: amount,
              },
            ]
          : [],
      note,
      source: "quick",
    });
  };

  const handleOpenQuickCash = (amount: number, note: string) => {
    if (amount <= 0) return;
    setCashCheckout({
      amount,
      items: [
        {
          productId: null,
          name: note || "รับชำระหน้าร้าน",
          unitPrice: amount,
          quantity: 1,
          subtotal: amount,
        },
      ],
      note,
      source: "quick",
    });
  };

  const handleToggleVoice = () => {
    unlockAudio();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        voice: {
          ...prev.settings.voice,
          enabled: !prev.settings.voice.enabled,
        },
      },
    }));
  };

  const handleReplayVoice = (amount: number) => {
    unlockAudio();
    const res = announcePayment(amount, {
      ...state.settings.voice,
      enabled: true,
    });
    showToast("กำลังอ่านยอดรับเงิน", `🔊 ${res.text}`);
  };

  const handleSimulateAutoWebhook = async (token: string, amount: number) => {
    unlockAudio();
    // Ensure settings use this token and autoCheck is enabled so poller catches it
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        autoCheck: {
          ...prev.settings.autoCheck,
          enabled: true,
          webhookToken: token,
        },
      },
    }));

    setSettingsOpen(false);
    setActiveTab("charge");

    await fetch("/api/payments/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        app: "K PLUS",
        rawText: `เงินเข้าบัญชี xxx-x-x1234-x จำนวน ${amount.toFixed(2)} บาท`,
      }),
    });
  };

  const handleVoidOrder = (orderId: string) => {
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target || target.status === "voided") return prev;

      const restoredProducts = prev.products.map((p) => {
        const qty = target.items
          .filter((i) => i.productId === p.id)
          .reduce((sum, i) => sum + i.quantity, 0);
        return qty > 0 ? { ...p, stock: p.stock + qty } : p;
      });

      return {
        ...prev,
        products: restoredProducts,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, status: "voided", voidedAt: new Date().toISOString() }
            : o,
        ),
      };
    });
    showToast("ยกเลิกบิลเรียบร้อย", "ปรับยอดขายและคืนสต็อกสินค้าแล้ว");
  };

  const handleSaveProduct = (product: Product) => {
    setState((prev) => {
      const exists = prev.products.some((p) => p.id === product.id);
      return {
        ...prev,
        products: exists
          ? prev.products.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev.products],
      };
    });
    showToast("บันทึกสินค้าแล้ว", product.name);
  };

  const handleDeleteProduct = (productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
    showToast("ลบสินค้าแล้ว", "อัปเดตรายการสินค้าเรียบร้อย");
  };

  const handleAdjustStock = (productId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p,
      ),
    }));
  };

  const handleSaveSettings = (nextSettings: ShopSettings) => {
    setState((prev) => ({ ...prev, settings: nextSettings }));
    showToast("บันทึกการตั้งค่าแล้ว", nextSettings.shopName);
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-slate-50 shadow-xl sm:border-x sm:border-slate-200">
      {/* Clean Customer-Safe Header (No sales totals or bill counts exposed!) */}
      <header className="safe-pt sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-3.5 pb-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon-192.png"
            alt={state.settings.shopName}
            className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
          />
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900">
              {state.settings.shopName}
            </h1>
            <p className="truncate text-[11px] text-slate-400">
              {activeTab === "charge"
                ? "รับชำระเงินหน้าร้าน"
                : state.settings.branchName}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleVoice}
            aria-label={
              state.settings.voice.enabled
                ? "ปิดเสียงแจ้งเตือนรับเงิน"
                : "เปิดเสียงแจ้งเตือนรับเงิน"
            }
            className={`flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition active:scale-95 ${
              state.settings.voice.enabled
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {state.settings.voice.enabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span>{state.settings.voice.enabled ? "เสียงเปิด" : "ปิดเสียง"}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="ตั้งค่าร้าน"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Full-Screen Payment Confirmed Flash Overlay (Customer + Vendor visual confirmation) */}
      {paidFlash && (
        <button
          type="button"
          onClick={() => setPaidFlash(null)}
          aria-label="ปิดหน้าจอยืนยันรับเงิน"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-emerald-600/95 px-6 text-center text-white backdrop-blur-sm"
        >
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white/20">
            <CheckCircle2 className="h-12 w-12 text-white" />
          </div>
          <p className="text-lg font-semibold text-emerald-100">รับเงินเรียบร้อยแล้ว</p>
          <p className="tabular-nums mt-1 text-5xl font-bold">
            ฿{formatBaht(paidFlash.amount)}
          </p>
          <p className="mt-3 max-w-xs rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium text-white">
            {paidFlash.subtitle}
          </p>
          <p className="mt-6 text-xs text-emerald-100/80">แตะเพื่อปิด</p>
        </button>
      )}

      {/* Toast Notification Banner */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-16 z-40 w-[calc(100%-24px)] max-w-[448px] -translate-x-1/2 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-2xl"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <p className="text-sm font-bold">{toast.title}</p>
              <p className="truncate text-xs text-slate-300">{toast.subtitle}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex flex-1 flex-col">
        {activeTab === "charge" && (
          <QuickChargeTab
            settings={state.settings}
            resetSignal={quickResetSignal}
            onConfirmPromptPay={handleQuickPromptPay}
            onOpenFullQr={handleOpenQuickQr}
            onOpenCash={handleOpenQuickCash}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === "catalog" && (
          <CatalogTab
            products={state.products}
            onCheckoutPromptPay={(items, total, note) =>
              setQrCheckout({ amount: total, items, note, source: "catalog" })
            }
            onCheckoutCash={(items, total, note) =>
              setCashCheckout({ amount: total, items, note, source: "catalog" })
            }
          />
        )}

        {activeTab === "orders" && (
          <OrdersTab
            shopName={state.settings.shopName}
            orders={state.orders}
            onVoidOrder={handleVoidOrder}
            onReplayVoice={handleReplayVoice}
          />
        )}

        {activeTab === "products" && (
          <ProductsTab
            products={state.products}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onAdjustStock={handleAdjustStock}
          />
        )}

        {activeTab === "reports" && <ReportsTab orders={state.orders} />}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav
        aria-label="เมนูหลัก"
        className="safe-pb sticky bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white/95 pt-1.5 backdrop-blur-md"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold transition ${
                active ? "text-emerald-600" : "text-slate-400"
              }`}
            >
              <div
                className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                  active ? "bg-emerald-50" : ""
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <CustomerQrModal
        open={Boolean(qrCheckout)}
        amount={qrCheckout?.amount ?? 0}
        items={qrCheckout?.source === "catalog" ? qrCheckout.items : undefined}
        note={qrCheckout?.note}
        settings={state.settings}
        onClose={() => setQrCheckout(null)}
        onConfirmPaid={() => {
          if (!qrCheckout || qrCheckout.amount <= 0) return;
          recordOrder({
            amount: qrCheckout.amount,
            items: qrCheckout.items,
            paymentMethod: "promptpay",
            note: qrCheckout.note,
            source: qrCheckout.source,
          });
          if (qrCheckout.source === "quick") {
            setQuickResetSignal((n) => n + 1);
          }
          setQrCheckout(null);
        }}
        onSwitchToCash={
          qrCheckout && qrCheckout.amount > 0
            ? () => {
                const pending = qrCheckout;
                setQrCheckout(null);
                setCashCheckout(pending);
              }
            : undefined
        }
      />

      <CashCheckoutModal
        open={Boolean(cashCheckout)}
        amount={cashCheckout?.amount ?? 0}
        onClose={() => setCashCheckout(null)}
        onConfirmCash={(cashReceived, changeAmount) => {
          if (!cashCheckout) return;
          recordOrder({
            amount: cashCheckout.amount,
            items: cashCheckout.items,
            paymentMethod: "cash",
            note: cashCheckout.note,
            source: cashCheckout.source,
            cashReceived,
            changeAmount,
          });
          if (cashCheckout.source === "quick") {
            setQuickResetSignal((n) => n + 1);
          }
          setCashCheckout(null);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        settings={state.settings}
        fullState={state}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onTestVoice={(amt, voiceOverride) => {
          unlockAudio();
          const res = announcePayment(amt, voiceOverride);
          showToast("ทดสอบเสียงแจ้งเตือน", `🔊 ${res.text}`);
        }}
        onSimulateAutoWebhook={handleSimulateAutoWebhook}
        onImportState={(imported) => {
          setState(imported);
          showToast("นำเข้าข้อมูลสำเร็จ", "โหลดรายการสินค้าและประวัติการขายแล้ว");
        }}
      />
    </div>
  );
}
