import type { PosPersistedState, Product, ShopSettings } from "@/types/pos";

export const STORAGE_KEY = "somnamkam_pos_state_v1";
export const CURRENT_SCHEMA_VERSION = 1;

export const DEFAULT_CATEGORIES = ["เครื่องดื่ม", "อาหาร", "ขนม", "อื่นๆ"];

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: "Somnamkam Shop",
  branchName: "สาขาหลัก",
  promptPayId: "0812345678",
  promptPayName: "สมน้ำคำ ช็อป (ตัวอย่าง)",
  isDefaultPromptPay: true,
  quickAmounts: [20, 50, 100, 500],
  voice: {
    enabled: true,
    chimeEnabled: true,
    rate: 1.0,
    pitch: 1.0,
    template: "ได้รับเงินจำนวน {amount} แล้วค่ะ",
  },
};

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    name: "อเมริกาโน่เย็น",
    price: 55,
    category: "เครื่องดื่ม",
    sku: "DRK-001",
    stock: 50,
    active: true,
    emoji: "☕",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-2",
    name: "ชาไทยเย็น",
    price: 50,
    category: "เครื่องดื่ม",
    sku: "DRK-002",
    stock: 45,
    active: true,
    emoji: "🧋",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-3",
    name: "มัทฉะลาเต้เย็น",
    price: 65,
    category: "เครื่องดื่ม",
    sku: "DRK-003",
    stock: 30,
    active: true,
    emoji: "🍵",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-4",
    name: "น้ำดื่มเย็น",
    price: 15,
    category: "เครื่องดื่ม",
    sku: "DRK-004",
    stock: 100,
    active: true,
    emoji: "💧",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-5",
    name: "ข้าวกะเพราไก่ไข่ดาว",
    price: 65,
    category: "อาหาร",
    sku: "FOD-001",
    stock: 25,
    active: true,
    emoji: "🍳",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-6",
    name: "ข้าวผัดหมู",
    price: 60,
    category: "อาหาร",
    sku: "FOD-002",
    stock: 25,
    active: true,
    emoji: "🍚",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-7",
    name: "ครัวซองต์เนยสด",
    price: 55,
    category: "ขนม",
    sku: "SNK-001",
    stock: 20,
    active: true,
    emoji: "🥐",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-8",
    name: "ขนมปังปิ้งเนยนม",
    price: 35,
    category: "ขนม",
    sku: "SNK-002",
    stock: 40,
    active: true,
    emoji: "🍞",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export function createDefaultState(): PosPersistedState {
  return {
    version: CURRENT_SCHEMA_VERSION,
    settings: {
      ...DEFAULT_SETTINGS,
      voice: { ...DEFAULT_SETTINGS.voice },
      quickAmounts: [...DEFAULT_SETTINGS.quickAmounts],
    },
    products: DEFAULT_PRODUCTS.map((p) => ({ ...p })),
    orders: [],
  };
}

export function loadPosState(): PosPersistedState {
  if (typeof window === "undefined") {
    return createDefaultState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<PosPersistedState>;
    const fallback = createDefaultState();

    return {
      version: CURRENT_SCHEMA_VERSION,
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        voice: {
          ...fallback.settings.voice,
          ...(parsed.settings?.voice ?? {}),
        },
        quickAmounts:
          Array.isArray(parsed.settings?.quickAmounts) && parsed.settings.quickAmounts.length > 0
            ? parsed.settings.quickAmounts
            : fallback.settings.quickAmounts,
      },
      products: Array.isArray(parsed.products) ? parsed.products : fallback.products,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return createDefaultState();
  }
}

export function savePosState(state: PosPersistedState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or private browsing restriction
  }
}
