import {
  products,
  type ProductColor,
  type ProductType,
} from "@/lib/products";

export type OrderNotification = {
  orderCode: string;
  productType: ProductType;
  color: ProductColor;
  graduateName: string;
  degree: string;
  customerName: string;
  customerWhatsapp: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

export const orderStatuses = [
  "Pesanan diterima",
  "Sedang diproses",
  "Siap dikirim",
  "Dalam pengiriman",
  "Selesai",
  "Dibatalkan",
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export type TrackedOrder = {
  orderCode: string;
  productName: string;
  createdAt: string;
  quantity: number;
  totalPrice: number;
  status: OrderStatus;
};

type AppsScriptEnvironmentVariable = "GOOGLE_APPS_SCRIPT_URL" | "GOOGLE_APPS_SCRIPT_SECRET";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return orderStatuses.some((status) => status === value);
}

export function getAppsScriptConfiguration() {
  const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim();
  const appsScriptSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim();

  if (!appsScriptUrl && !appsScriptSecret) {
    return {
      configured: false,
      warning: "Google Sheets belum terhubung; pesanan tetap tersimpan di sistem lokal.",
    };
  }

  if (!appsScriptUrl || !appsScriptSecret) {
    return {
      configured: false,
      warning: "Konfigurasi Google Sheets belum lengkap; pesanan tetap tersimpan di sistem lokal.",
    };
  }

  try {
    const url = new URL(appsScriptUrl);

    if (
      url.protocol !== "https:" ||
      url.hostname !== "script.google.com" ||
      !url.pathname.startsWith("/macros/s/") ||
      !url.pathname.endsWith("/exec")
    ) {
      return {
        configured: false,
        warning: "URL Google Apps Script tidak valid; pesanan tetap tersimpan di sistem lokal.",
      };
    }
  } catch {
    return {
      configured: false,
      warning: "URL Google Apps Script tidak valid; pesanan tetap tersimpan di sistem lokal.",
    };
  }

  return { configured: true, warning: "" };
}

function getRequiredEnvironmentVariable(name: AppsScriptEnvironmentVariable) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

async function postToAppsScript(payload: Record<string, unknown>) {
  const endpoint = getRequiredEnvironmentVariable("GOOGLE_APPS_SCRIPT_URL");
  const secret = getRequiredEnvironmentVariable("GOOGLE_APPS_SCRIPT_SECRET");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, secret }),
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(`Google Apps Script request failed (HTTP ${response.status}).`);
  }

  const result: unknown = await response.json();

  if (!isRecord(result)) {
    throw new Error("Google Apps Script returned an invalid response.");
  }

  return result;
}

function formatPrice(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export async function appendOrderThroughAppsScript(order: OrderNotification) {
  const result = await postToAppsScript({
    order: {
      ...order,
      productName: products[order.productType].name,
      createdAt: new Date().toISOString(),
    },
  });

  if (result.ok !== true) {
    throw new Error("Google Apps Script did not confirm saving the order.");
  }
}

export async function getOrderStatusThroughAppsScript(orderCode: string): Promise<TrackedOrder | null> {
  const result = await postToAppsScript({ action: "track", orderCode });

  if (result.ok !== true) {
    throw new Error("Google Apps Script could not retrieve the order status.");
  }

  if (result.found === false) {
    return null;
  }

  if (
    result.found !== true ||
    typeof result.orderCode !== "string" ||
    typeof result.productName !== "string" ||
    typeof result.createdAt !== "string" ||
    typeof result.quantity !== "number" ||
    !Number.isInteger(result.quantity) ||
    typeof result.totalPrice !== "number" ||
    !Number.isFinite(result.totalPrice) ||
    !isOrderStatus(result.status)
  ) {
    throw new Error("Google Apps Script returned invalid order status data.");
  }

  return {
    orderCode: result.orderCode,
    productName: result.productName,
    createdAt: result.createdAt,
    quantity: result.quantity,
    totalPrice: result.totalPrice,
    status: result.status,
  };
}

export function createWhatsAppLink(order: OrderNotification) {
  const message = [
    "Halo anisann., saya ingin memesan selempang wisuda.",
    `Kode pesanan: ${order.orderCode}`,
    `Produk: ${products[order.productType].name}`,
    `Warna: ${order.color}`,
    `Nama di selempang: ${order.graduateName}`,
    `Gelar / jurusan: ${order.degree}`,
    `Nama pemesan: ${order.customerName}`,
    `WhatsApp pemesan: ${order.customerWhatsapp}`,
    `Jumlah: ${order.quantity}`,
    `Harga satuan: ${formatPrice(order.unitPrice)}`,
    `Total: ${formatPrice(order.totalPrice)}`,
  ].join("\n");

  return `https://wa.me/6282199837385?text=${encodeURIComponent(message)}`;
}
