export type PaymentMethod = "promptpay" | "cash";

export type OrderStatus = "completed" | "voided";

export type PosTab = "charge" | "catalog" | "orders" | "products" | "reports";

export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  sku: string;
  stock: number;
  active: boolean;
  emoji: string;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  productId: string | null;
  name: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  receiptNo: string;
  items: OrderItem[];
  total: number;
  paymentMethod: PaymentMethod;
  cashReceived?: number;
  changeAmount?: number;
  note?: string;
  status: OrderStatus;
  source: "quick" | "catalog" | "webhook";
  createdAt: string;
  voidedAt?: string;
}

export interface VoiceSettings {
  enabled: boolean;
  chimeEnabled: boolean;
  rate: number; // 0.7 - 1.3
  pitch: number; // 0.8 - 1.2
  template: string; // e.g. "ได้รับเงินจำนวน {amount} แล้วค่ะ"
}

export interface ShopSettings {
  shopName: string;
  branchName: string;
  promptPayId: string;
  promptPayName: string;
  isDefaultPromptPay: boolean;
  quickAmounts: number[];
  voice: VoiceSettings;
}

export interface PosPersistedState {
  version: number;
  settings: ShopSettings;
  products: Product[];
  orders: Order[];
}
