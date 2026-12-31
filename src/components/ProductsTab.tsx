"use client";

import { useMemo, useState } from "react";
import {
  Edit3,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Product } from "@/types/pos";
import { DEFAULT_CATEGORIES } from "@/lib/store";
import { formatBaht } from "@/lib/pos-utils";

interface ProductsTabProps {
  products: Product[];
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onAdjustStock: (productId: string, delta: number) => void;
}

const EMOJI_CHOICES = ["☕", "🧋", "🍵", "💧", "🥤", "🍳", "🍚", "🍜", "🥐", "🍞", "🍰", "🛍️"];

export function ProductsTab({
  products,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
}: ProductsTabProps) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [sku, setSku] = useState("");
  const [stock, setStock] = useState("20");
  const [emoji, setEmoji] = useState("🛍️");
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, search]);

  const openCreateModal = () => {
    setIsNew(true);
    setEditing({
      id: `prod-${Date.now()}`,
      name: "",
      price: 0,
      category: DEFAULT_CATEGORIES[0],
      sku: `SKU-${String(products.length + 1).padStart(3, "0")}`,
      stock: 20,
      active: true,
      emoji: "🛍️",
      createdAt: new Date().toISOString(),
    });
    setName("");
    setPrice("");
    setCategory(DEFAULT_CATEGORIES[0]);
    setSku(`SKU-${String(products.length + 1).padStart(3, "0")}`);
    setStock("20");
    setEmoji("🛍️");
    setActive(true);
    setFormError("");
  };

  const openEditModal = (product: Product) => {
    setIsNew(false);
    setEditing(product);
    setName(product.name);
    setPrice(String(product.price));
    setCategory(product.category);
    setSku(product.sku);
    setStock(String(product.stock));
    setEmoji(product.emoji || "🛍️");
    setActive(product.active);
    setFormError("");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const trimmedName = name.trim();
    const numPrice = Number(price);
    const numStock = Math.max(0, Math.floor(Number(stock) || 0));

    if (!trimmedName) {
      setFormError("กรุณากรอกชื่อสินค้า");
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setFormError("กรุณากรอกราคาที่มากกว่า 0");
      return;
    }

    onSaveProduct({
      ...editing,
      name: trimmedName,
      price: Math.round(numPrice * 100) / 100,
      category: category.trim() || "อื่นๆ",
      sku: sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      stock: numStock,
      emoji,
      active,
    });
    setEditing(null);
  };

  return (
    <div className="flex flex-1 flex-col px-3.5 pb-6 pt-3">
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาสินค้า..."
            className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-emerald-500"
          />
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>เพิ่มสินค้า</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white py-14 text-center text-slate-400">
          <Package className="mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm font-medium text-slate-500">ยังไม่มีสินค้า</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((product) => (
            <div
              key={product.id}
              className={`flex items-center justify-between gap-2 rounded-2xl border p-3 shadow-sm ${
                product.active
                  ? "border-slate-200/80 bg-white"
                  : "border-slate-200 bg-slate-50 opacity-65"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl">
                  {product.emoji || "🛍️"}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {product.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    <span className="tabular-nums font-bold text-emerald-700">
                      ฿{formatBaht(product.price)}
                    </span>{" "}
                    • {product.category}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => onAdjustStock(product.id, -1)}
                    aria-label="ลดสต็อก"
                    className="flex h-8 w-7 items-center justify-center text-slate-600"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="tabular-nums min-w-[26px] text-center text-xs font-bold text-slate-800">
                    {product.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustStock(product.id, 1)}
                    aria-label="เพิ่มสต็อก"
                    className="flex h-8 w-7 items-center justify-center text-slate-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openEditModal(product)}
                  aria-label="แก้ไขสินค้า"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:scale-95"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={isNew ? "เพิ่มสินค้าใหม่" : "แก้ไขสินค้า"}
        >
          <form
            onSubmit={handleSave}
            className="safe-pb max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {isNew ? "เพิ่มสินค้าใหม่" : "แก้ไขสินค้า"}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="ปิด"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {formError}
              </p>
            )}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  ไอคอนสินค้า
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_CHOICES.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => setEmoji(e)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg transition ${
                        emoji === e
                          ? "bg-emerald-100 ring-2 ring-emerald-500"
                          : "bg-slate-100"
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  ชื่อสินค้า
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น ลาเต้เย็น"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    ราคา (บาท)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="50"
                    className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    จำนวนคงเหลือ
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    หมวดหมู่
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    {DEFAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    รหัส SKU
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                <span>เปิดขายสินค้านี้ในเมนู</span>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>
            </div>

            <div className="mt-5 flex gap-2">
              {!isNew && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProduct(editing.id);
                    setEditing(null);
                  }}
                  aria-label="ลบสินค้า"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 active:scale-95"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
              <button
                type="submit"
                className="flex h-12 flex-1 items-center justify-center rounded-2xl bg-emerald-600 text-sm font-bold text-white shadow-md shadow-emerald-600/20 active:scale-[0.98]"
              >
                บันทึกสินค้า
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
