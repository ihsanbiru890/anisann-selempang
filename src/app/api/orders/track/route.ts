import { NextResponse } from "next/server";
import {
  getAppsScriptConfiguration,
  getOrderStatusThroughAppsScript,
} from "@/lib/order-integrations";

export const runtime = "nodejs";
export const maxDuration = 30;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format ID pesanan tidak valid." }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.orderCode !== "string") {
    return NextResponse.json({ error: "Masukkan ID pesanan." }, { status: 400 });
  }

  const orderCode = body.orderCode.trim().toUpperCase();

  if (!/^AN-[0-9A-F]{8,12}$/.test(orderCode)) {
    return NextResponse.json({ error: "Format ID pesanan tidak valid." }, { status: 400 });
  }

  const configuration = getAppsScriptConfiguration();

  if (!configuration.configured) {
    return NextResponse.json(
      { error: "Pelacakan pesanan belum tersedia. Google Sheets belum terhubung." },
      { status: 503 },
    );
  }

  try {
    const order = await getOrderStatusThroughAppsScript(orderCode);

    if (!order) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan. Periksa kembali ID pesananmu." },
        { status: 404 },
      );
    }

    return NextResponse.json(order);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error("Google Sheets order tracking failed", { orderCode, reason });

    return NextResponse.json(
      { error: "Status pesanan belum bisa diambil. Coba lagi sebentar." },
      { status: 502 },
    );
  }
}
