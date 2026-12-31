"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { createDefaultState, loadPosState, savePosState } from "@/lib/store";
import { formatBaht, generateReceiptNo, isSameLocalDay } from "@/lib/pos-utils";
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

  useEffect(() => {
    setState(loadPosState());
    setHydrated(true);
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
    }, 3600);
  }, []);

  const todayStats = useMemo(() => {
    const todayCompleted = state.orders.filter(
      (o) => o.status === "completed" && isSameLocalDay(o.createdAt),
    );
    const total = todayCompleted.reduce((sum, o) => sum + o.total, 0);
    return {
      total,
      count: todayCompleted.length,
      latestOrder: todayCompleted[0] ?? null,
    };
  }, [state.orders]);

  const recordOrder = useCallback(
    (params: {
      amount: number;
      items: OrderItem[];
      paymentMethod: PaymentMethod;
      note?: string;
      source: "quick" | "catalog";
      cashReceived?: number;
      changeAmount?: number;
    }) => {
      const { amount, items, paymentMethod, note, source, cashReceived, changeAmount } = params;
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

        // Deduct stock for catalog items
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

      showToast(
        `รับเงินแล้ว ฿${formatBaht(amount)} (${
          paymentMethod === "promptpay" ? "PromptPay" : "เงินสด"
        })`,
        state.settings.voice.enabled
          ? `🔊 ${announcement.text}`
          : "บันทึกใบเสร็จเรียบร้อยแล้ว",
      );
    },
    [state.settings.voice, showToast],
  );

  const handleQuickPromptPay = (amount: number, note: string) => {
    recordOrder({
      amount,
      items: [
        {
          productId: null,
          name: note || "รับชำระด่วน",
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
                name: note || "รับชำระด่วน",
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
          name: note || "รับชำระด่วน",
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
    setState((prev) => {
      const nextEnabled = !prev.settings.voice.enabled;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          voice: {
            ...prev.settings.voice,
            enabled: nextEnabled,
          },
        },
      };
    });
  };

  const handleReplayVoice = (amount: number) => {
    unlockAudio();
    const res = announcePayment(amount, {
      ...state.settings.voice,
      enabled: true,
    });
    showToast("กำลังอ่านยอดรับเงิน", `🔊 ${res.text}`);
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
      {/* Top Compact Header */}
      <header className="safe-pt sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-3.5 pb-2.5 backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900">
              {state.settings.shopName}
            </h1>
            <span className="tabular-nums shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              วันนี้ ฿{formatBaht(todayStats.total)}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {state.settings.branchName} • {todayStats.count} บิลวันนี้
          </p>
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
            latestOrder={todayStats.latestOrder}
            resetSignal={quickResetSignal}
            onConfirmPromptPay={handleQuickPromptPay}
            onOpenFullQr={handleOpenQuickQr}
            onOpenCash={handleOpenQuickCash}
            onReplayVoice={handleReplayVoice}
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
        onTestVoice={(amt) => {
          unlockAudio();
          announcePayment(amt, { ...state.settings.voice, enabled: true });
        }}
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
        onImportState={(imported) => {
          setState(imported);
          showToast("นำเข้าข้อมูลสำเร็จ", "โหลดรายการสินค้าและประวัติการขายแล้ว");
        }}
      />
    </div>
  );
}
