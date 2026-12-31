"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import type { CartItem, OrderItem, Product } from "@/types/pos";
import { formatBaht } from "@/lib/pos-utils";

interface CatalogTabProps {
  products: Product[];
  onCheckoutPromptPay: (items: OrderItem[], total: number, note: string) => void;
  onCheckoutCash: (items: OrderItem[], total: number, note: string) => void;
}

export function CatalogTab({
  products,
  onCheckoutPromptPay,
  onCheckoutCash,
}: CatalogTabProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ทั้งหมด");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState("");

  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products],
  );

  const categories = useMemo(() => {
    const set = new Set<string>(["ทั้งหมด"]);
    for (const p of activeProducts) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [activeProducts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchCat = selectedCategory === "ทั้งหมด" || p.category === selectedCategory;
      const matchSearch =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [activeProducts, selectedCategory, search]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.product.id, item.quantity);
    }
    return map;
  }, [cart]);

  const totalItems = useMemo(
    () => cart.reduce((sum, i) => sum + i.quantity, 0),
    [cart],
  );

  const totalAmount = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0) * 100,
      ) / 100,
    [cart],
  );

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx === -1) {
        return [...prev, { product, quantity: 1 }];
      }
      return prev.map((item, i) =>
        i === idx ? { ...item, quantity: item.quantity + 1 } : item,
      );
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const buildOrderItems = (): OrderItem[] =>
    cart.map((item) => ({
      productId: item.product.id,
      name: item.product.name,
      unitPrice: item.product.price,
      quantity: item.quantity,
      subtotal: Math.round(item.product.price * item.quantity * 100) / 100,
    }));

  const handlePayPromptPay = () => {
    if (cart.length === 0) return;
    onCheckoutPromptPay(buildOrderItems(), totalAmount, note.trim());
    setCart([]);
    setNote("");
    setCartOpen(false);
  };

  const handlePayCash = () => {
    if (cart.length === 0) return;
    onCheckoutCash(buildOrderItems(), totalAmount, note.trim());
    setCart([]);
    setNote("");
    setCartOpen(false);
  };

  return (
    <div className="flex flex-1 flex-col px-3.5 pb-24 pt-3">
      {/* Search */}
      <div className="relative mb-2.5">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาสินค้า หรือรหัส SKU..."
          className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-emerald-500"
        />
      </div>

      {/* Category tabs */}
      <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto pb-0.5">
        {categories.map((cat) => {
          const active = cat === selectedCategory;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white py-12 text-center text-slate-400">
          <ShoppingBag className="mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm font-medium text-slate-500">ไม่พบสินค้าที่ค้นหา</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {filtered.map((product) => {
            const qty = cartQtyMap.get(product.id) ?? 0;
            const lowStock = product.stock <= 5;
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => addToCart(product)}
                className={`relative flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition active:scale-[0.98] ${
                  qty > 0
                    ? "border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/30"
                    : "border-slate-200/80 bg-white"
                }`}
              >
                {qty > 0 && (
                  <span className="tabular-nums absolute right-2.5 top-2.5 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-bold text-white shadow-sm">
                    {qty}
                  </span>
                )}
                <div>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-xl">
                    {product.emoji || "🛍️"}
                  </div>
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                    {product.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{product.category}</p>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <span className="tabular-nums text-base font-bold text-emerald-700">
                    ฿{formatBaht(product.price)}
                  </span>
                  <span
                    className={`tabular-nums text-[10px] font-medium ${
                      lowStock ? "text-amber-600" : "text-slate-400"
                    }`}
                  >
                    คลัง {product.stock}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed bottom-[74px] left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 px-3.5">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex h-14 w-full items-center justify-between rounded-2xl bg-slate-900 px-4 text-white shadow-xl active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <span className="tabular-nums flex h-7 min-w-[28px] items-center justify-center rounded-xl bg-emerald-500 px-2 text-xs font-bold text-white">
                {totalItems}
              </span>
              <span className="text-sm font-semibold">ดูตะกร้าและคิดเงิน</span>
            </div>
            <span className="tabular-nums text-lg font-bold text-emerald-400">
              ฿{formatBaht(totalAmount)}
            </span>
          </button>
        </div>
      )}

      {/* Cart Drawer Modal */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="ตะกร้าสินค้า"
        >
          <div className="safe-pb flex max-h-[90dvh] w-full max-w-[460px] flex-col rounded-t-3xl bg-white p-4 shadow-2xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ตะกร้าสินค้า ({totalItems} ชิ้น)
                </h2>
                <p className="text-xs text-slate-500">ตรวจสอบรายการก่อนชำระเงิน</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setCartOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>ล้าง</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="ปิดตะกร้า"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto py-1">
              {cart.map((item) => (
                <div
                  key={item.product.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.product.emoji} {item.product.name}
                    </p>
                    <p className="tabular-nums text-xs text-slate-500">
                      ฿{formatBaht(item.product.price)} × {item.quantity} ={" "}
                      <span className="font-semibold text-emerald-700">
                        ฿{formatBaht(item.product.price * item.quantity)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, -1)}
                      aria-label="ลดจำนวน"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 active:scale-95"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="tabular-nums w-6 text-center text-sm font-bold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, 1)}
                      aria-label="เพิ่มจำนวน"
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="หมายเหตุออเดอร์ (เช่น หวานน้อย, โต๊ะ 2)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-sm font-semibold text-slate-600">ยอดรวมสุทธิ</span>
              <span className="tabular-nums text-2xl font-bold text-slate-900">
                ฿{formatBaht(totalAmount)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handlePayCash}
                className="flex h-13 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 text-sm font-bold text-slate-800 active:scale-[0.98]"
              >
                <Banknote className="h-4 w-4 text-emerald-600" />
                <span>เงินสด</span>
              </button>
              <button
                type="button"
                onClick={handlePayPromptPay}
                className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 active:scale-[0.98]"
              >
                <QrCode className="h-4 w-4" />
                <span>PromptPay QR</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
