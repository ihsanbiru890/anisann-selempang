import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/db";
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
    const { error } = await getSupabaseAdminClient()
      .from("orders")
      .insert({
        order_code: orderCode,
        product_type: product.name,
        color: data.color,
        graduate_name: data.graduateName.trim(),
        degree: data.degree.trim(),
        customer_name: data.customerName.trim(),
        whatsapp: data.whatsapp.trim(),
        quantity: data.quantity,
        unit_price: product.price,
        total_price: totalPrice,
        data_consent: true,
      });

    if (error) {
      throw new Error(error.message);
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error("Supabase order save failed", { orderCode, reason });

    return NextResponse.json(
      { error: "Pesanan gagal disimpan ke Supabase. Periksa terminal server." },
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
      googleSheetsWarning = "Google Sheets gagal diperbarui; pesanan tetap tersimpan di Supabase.";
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
