import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { database } from "@/lib/db";
import { isProductColor, isProductType, products } from "@/lib/products";
import {
  appendOrderThroughAppsScript,
  createWhatsAppLink,
  getAppsScriptConfiguration,
  type OrderNotification,
} from "@/lib/order-integrations";

export const runtime = "nodejs";
export const maxDuration = 30;

function isNonEmptyString(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data pesanan tidak valid." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data pesanan tidak lengkap." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;

  if (
    !isProductType(data.productType) ||
    !isProductColor(data.color) ||
    !isNonEmptyString(data.graduateName, 60) ||
    !isNonEmptyString(data.degree, 60) ||
    !isNonEmptyString(data.customerName, 80) ||
    !isNonEmptyString(data.whatsapp, 20) ||
    data.dataConsent !== true ||
    typeof data.quantity !== "number" ||
    !Number.isInteger(data.quantity) ||
    data.quantity < 1 ||
    data.quantity > 10
  ) {
    return NextResponse.json({ error: "Periksa kembali detail pesananmu." }, { status: 400 });
  }

  const product = products[data.productType];
  const orderCode = `AN-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
  const totalPrice = product.price * data.quantity;
  const order: OrderNotification = {
    orderCode,
    productType: data.productType,
    color: data.color,
    graduateName: data.graduateName.trim(),
    degree: data.degree.trim(),
    customerName: data.customerName.trim(),
    customerWhatsapp: data.whatsapp.trim(),
    quantity: data.quantity,
    unitPrice: product.price,
    totalPrice,
  };

  try {
    database
      .prepare(
        `INSERT INTO orders (
          order_code, product_type, color, graduate_name, degree,
          customer_name, whatsapp, quantity, unit_price, total_price, data_consent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        orderCode,
        product.name,
        data.color,
        data.graduateName.trim(),
        data.degree.trim(),
        data.customerName.trim(),
        data.whatsapp.trim(),
        data.quantity,
        product.price,
        totalPrice,
        1,
      );
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error("Local order save failed", { orderCode, reason });

    return NextResponse.json(
      { error: "Pesanan gagal disimpan di sistem lokal. Periksa terminal Next.js." },
      { status: 500 },
    );
  }

  const sheetsConfiguration = getAppsScriptConfiguration();
  let googleSheetsSynced = false;
  let googleSheetsWarning = sheetsConfiguration.warning;

  if (sheetsConfiguration.configured) {
    try {
      await appendOrderThroughAppsScript(order);
      googleSheetsSynced = true;
      googleSheetsWarning = "";
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown error";
      console.error("Google Sheets append failed", { orderCode, reason });
      googleSheetsWarning = "Google Sheets gagal diperbarui; pesanan tetap tersimpan di sistem lokal.";
    }
  }

  return NextResponse.json(
    {
      orderCode,
      totalPrice,
      whatsappUrl: createWhatsAppLink(order),
      googleSheetsSynced,
      googleSheetsWarning,
    },
    { status: 201 },
  );
}
