"use client";

import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  colorOptions,
  products,
  type ProductColor,
  type ProductType,
} from "@/lib/products";
import {
  orderStatuses,
  type OrderStatus,
  type TrackedOrder,
} from "@/lib/order-integrations";

type OrderReceipt = {
  orderCode: string;
  productName: string;
  color: string;
  graduateName: string;
  degree: string;
  customerName: string;
  customerWhatsapp: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  createdAt: string;
  status: OrderStatus;
};

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTrackedOrder(value: unknown): value is TrackedOrder {
  return (
    isRecord(value) &&
    typeof value.orderCode === "string" &&
    typeof value.productName === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.quantity === "number" &&
    typeof value.totalPrice === "number" &&
    orderStatuses.some((status) => status === value.status)
  );
}

export default function Home() {
  const [productType, setProductType] = useState<ProductType>("satin");
  const [color, setColor] = useState<ProductColor>(colorOptions[0].name);
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOrderOpen, setIsOrderOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [googleSheetsWarning, setGoogleSheetsWarning] = useState("");
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [receiptPdfError, setReceiptPdfError] = useState("");
  const [trackCode, setTrackCode] = useState("");
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [trackingError, setTrackingError] = useState("");
  const [isTracking, setIsTracking] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const selectedProduct = products[productType];

  useEffect(() => {
    const dialog = dialogRef.current;

    if (isOrderOpen && dialog && !dialog.open) {
      dialog.showModal();
    } else if (!isOrderOpen && dialog?.open) {
      dialog.close();
    }
  }, [isOrderOpen]);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    setWhatsappUrl("");
    setGoogleSheetsWarning("");
    const order = {
      productType,
      color,
      quantity,
      graduateName: formData.get("graduateName"),
      degree: formData.get("degree"),
      customerName: formData.get("customerName"),
      whatsapp: formData.get("whatsapp"),
      dataConsent: formData.get("dataConsent") === "on",
    };

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order),
      });
      const responseText = await response.text();
      let result: unknown;

      try {
        result = responseText ? JSON.parse(responseText) as unknown : null;
      } catch {
        console.error("Order API returned an invalid response", {
          status: response.status,
          bodyLength: responseText.length,
        });
        throw new Error(`Server gagal memproses pesanan (HTTP ${response.status}). Periksa terminal Next.js.`);
      }

      if (!isRecord(result)) {
        throw new Error(`Server tidak memberi respons pesanan yang valid (HTTP ${response.status}). Periksa terminal Next.js.`);
      }

      if (!response.ok) {
        const errorMessage = typeof result.error === "string"
          ? result.error
          : "Pesanan belum dapat diproses. Coba lagi, ya.";
        throw new Error(errorMessage);
      }

      if (
        typeof result.orderCode !== "string" ||
        typeof result.totalPrice !== "number" ||
        typeof result.whatsappUrl !== "string"
      ) {
        throw new Error("Respons pesanan tidak valid. Coba lagi.");
      }

      const receiptData: OrderReceipt = {
        orderCode: result.orderCode,
        productName: selectedProduct.name,
        color,
        graduateName: String(formData.get("graduateName") ?? ""),
        degree: String(formData.get("degree") ?? ""),
        customerName: String(formData.get("customerName") ?? ""),
        customerWhatsapp: String(formData.get("whatsapp") ?? ""),
        quantity,
        unitPrice: selectedProduct.price,
        totalPrice: result.totalPrice,
        createdAt: new Date().toISOString(),
        status: "Sedang diproses",
      };

      setReceipt(receiptData);
      setReceiptPdfError("");
      setWhatsappUrl(result.whatsappUrl);
      setGoogleSheetsWarning(
        typeof result.googleSheetsWarning === "string" ? result.googleSheetsWarning : "",
      );
      form.reset();
      setQuantity(1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kendala. Coba lagi, ya.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function downloadReceipt() {
    if (!receipt) {
      return;
    }

    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ format: "a5", unit: "mm" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const price = (amount: number) => formatPrice(amount).replace(/\u00a0/g, " ");
      let y = 22;

      pdf.setFillColor(250, 248, 244);
      pdf.rect(0, 0, pageWidth, pdf.internal.pageSize.getHeight(), "F");
      pdf.setTextColor(137, 81, 90);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text("anisann.", 18, y);
      y += 10;

      pdf.setTextColor(52, 45, 44);
      pdf.setFontSize(12);
      pdf.text("STRUK PEMESANAN", 18, y);
      y += 5;
      pdf.setDrawColor(201, 170, 166);
      pdf.line(18, y, pageWidth - 18, y);
      y += 10;

      const details: Array<[string, string]> = [
        ["ID pesanan", receipt.orderCode],
        ["Tanggal", formatDate(receipt.createdAt)],
        ["Produk", receipt.productName],
        ["Warna", receipt.color],
        ["Nama di selempang", receipt.graduateName],
        ["Gelar / jurusan", receipt.degree],
        ["Nama pemesan", receipt.customerName],
        ["Jumlah", String(receipt.quantity)],
        ["Harga satuan", price(receipt.unitPrice)],
      ];

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);

      for (const [label, value] of details) {
        pdf.setTextColor(130, 118, 116);
        pdf.text(label, 18, y);
        pdf.setTextColor(52, 45, 44);
        const lines = pdf.splitTextToSize(value, pageWidth - 72);
        pdf.text(lines, 70, y);
        y += Math.max(7, lines.length * 4.5);
      }

      y += 2;
      pdf.setDrawColor(201, 170, 166);
      pdf.line(18, y, pageWidth - 18, y);
      y += 9;
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(137, 81, 90);
      pdf.text(`Total: ${price(receipt.totalPrice)}`, 18, y);
      y += 8;
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(52, 45, 44);
      pdf.text(`Status: ${receipt.status}`, 18, y);
      y += 12;
      pdf.setFontSize(8);
      pdf.setTextColor(130, 118, 116);
      pdf.text("Simpan ID pesanan ini untuk mengecek status di website.", 18, y, {
        maxWidth: pageWidth - 36,
      });
      pdf.save(`struk-${receipt.orderCode}.pdf`);
    } catch (error) {
      console.error("Order receipt PDF generation failed", error);
      setReceiptPdfError("Struk PDF gagal dibuat. Coba tekan tombol unduh lagi.");
    }
  }

  async function trackOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsTracking(true);
    setTrackingError("");
    setTrackedOrder(null);

    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode: trackCode }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const errorMessage = isRecord(result) && typeof result.error === "string"
          ? result.error
          : "Status pesanan belum bisa diambil. Coba lagi.";
        throw new Error(errorMessage);
      }

      if (!isTrackedOrder(result)) {
        throw new Error("Data status pesanan tidak valid. Coba lagi.");
      }

      setTrackedOrder(result);
    } catch (error) {
      setTrackingError(error instanceof Error ? error.message : "Terjadi kendala. Coba lagi.");
    } finally {
      setIsTracking(false);
    }
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#beranda" aria-label="anisann. beranda">
          <span className="brand-name">anisann<span>.</span></span>
        </a>
        <nav className="main-nav" aria-label="Navigasi utama">
          <a href="#koleksi">Koleksi</a>
          <a href="#lacak-pesanan">Lacak pesanan</a>
          <a href="#tentang">Cerita kami</a>
          <a href="#koleksi">Cara pesan</a>
        </nav>
        <a className="header-cta" href="#koleksi">Pesan sekarang <span aria-hidden="true">↗</span></a>
      </header>

      <section className="hero" id="beranda">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" />DETAIL KECIL, KENANGAN BESAR</div>
          <h1>Hari spesialmu,<br />pakai yang <em>personal.</em></h1>
          <p>Selempang wisuda yang dibuat khusus untuk ceritamu. Pilih warna, tulis nama, dan rayakan pencapaianmu dengan cara yang paling kamu.</p>
          <a className="primary-button" href="#koleksi">Temukan selempangmu <span aria-hidden="true">↗</span></a>
          <div className="hero-note">
            <div className="avatar-stack" aria-hidden="true"><span>A</span><span>N</span><span>S</span></div>
            <span>Dirangkai satu per satu, khusus untukmu</span>
          </div>
        </div>

        <div className="hero-art">
          <Image
            alt="Logo anisann. Selempang Wisuda"
            className="hero-logo-image"
            fill
            priority
            sizes="(max-width: 680px) 86vw, (max-width: 900px) 42vw, 36vw"
            src="/anisann-logo.png"
          />
        </div>
        <div className="hero-bottom">
          <span>01 / SELEMPANG YANG PUNYA CERITA</span>
          <a href="#koleksi">Jelajahi koleksi <span aria-hidden="true">↓</span></a>
        </div>
      </section>

      <section className="collection section-wrap" id="koleksi">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" />DIBUAT UNTUK HARI BESARMU</div>
            <h2>Pilih yang paling <em>kamu.</em></h2>
          </div>
          <p>Sembilan pilihan model selempang, dibuat dengan sepenuh hati. Pilih kartu untuk mulai memesan.</p>
        </div>
        <div className="product-grid">
          {Object.values(products).map((product, index) => {
            return (
              <button
                className={`product-card ${productType === product.id ? "is-selected" : ""}`}
                key={product.id}
                onClick={() => {
                  setProductType(product.id);
                  setReceipt(null);
                  setReceiptPdfError("");
                  setMessage("");
                  setWhatsappUrl("");
                  setGoogleSheetsWarning("");
                  setIsOrderOpen(true);
                }}
                type="button"
                aria-haspopup="dialog"
                aria-pressed={productType === product.id}
              >
                <span className="product-visual">
                  <Image
                    alt={product.name}
                    className="product-photo"
                    fill
                    priority={index < 3}
                    sizes="(max-width: 680px) 40vw, (max-width: 900px) 28vw, 22vw"
                    src={product.image}
                  />
                  <span className="visual-index">{String(index + 1).padStart(2, "0")}</span>
                  {product.tag && <span className="product-tag">{product.tag}</span>}
                </span>
                <span className="product-info">
                  <span className="product-title">{product.name}<span aria-hidden="true">↗</span></span>
                  <span className="product-description">{product.description}</span>
                  <span className="product-price">Mulai {formatPrice(product.price)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="tracking-section section-wrap" id="lacak-pesanan">
        <div className="tracking-card">
          <div className="eyebrow"><span className="eyebrow-line" />PANTAU PESANANMU</div>
          <h2>Cek status <em>pesanan.</em></h2>
          <p>Masukkan ID dari struk PDF untuk melihat status terbaru pesananmu.</p>
          <form className="tracking-form" onSubmit={trackOrder}>
            <label>
              <span>ID pesanan</span>
              <input
                autoCapitalize="characters"
                maxLength={15}
                onChange={(event) => setTrackCode(event.target.value.toUpperCase())}
                placeholder="Contoh: AN-12AB34CD56EF"
                required
                value={trackCode}
              />
            </label>
            <button className="primary-button" disabled={isTracking} type="submit">
              {isTracking ? "Mencari..." : "Lacak status"} <span aria-hidden="true">↗</span>
            </button>
          </form>
          {trackingError && <p aria-live="polite" className="form-message error">{trackingError}</p>}
          {trackedOrder && (
            <div aria-live="polite" className="tracking-result">
              <div><span>ID pesanan</span><strong>{trackedOrder.orderCode}</strong></div>
              <div><span>Produk</span><strong>{trackedOrder.productName}</strong></div>
              <div><span>Tanggal</span><strong>{formatDate(trackedOrder.createdAt)}</strong></div>
              <div><span>Jumlah</span><strong>{trackedOrder.quantity} selempang</strong></div>
              <div><span>Total</span><strong>{formatPrice(trackedOrder.totalPrice)}</strong></div>
              <div className="tracking-status"><span>Status terbaru</span><strong>{trackedOrder.status}</strong></div>
            </div>
          )}
          <p className="tracking-note">Status diperbarui oleh admin melalui Google Sheets.</p>
        </div>
      </section>

      <dialog
        aria-labelledby="order-dialog-title"
        className="order-dialog"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setIsOrderOpen(false);
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          setIsOrderOpen(false);
        }}
        onClose={() => setIsOrderOpen(false)}
        ref={dialogRef}
      >
        <div className="order-modal">
          <button
            aria-label="Tutup form pesanan"
            className="modal-close"
            onClick={() => setIsOrderOpen(false)}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
          <div className="order-intro">
            <div className="eyebrow"><span className="eyebrow-line" />SATU LANGKAH LAGI</div>
            <h2 id="order-dialog-title">Bikin jadi<br /><em>milikmu.</em></h2>
            <p>Kamu memilih {selectedProduct.name}. Isi detailnya, kami siapkan selempang spesial untuk hari kelulusanmu.</p>
            <div className="order-product-preview">
              <Image
                alt={selectedProduct.name}
                className="order-product-photo"
                fill
                sizes="(max-width: 680px) 90vw, 32vw"
                src={selectedProduct.image}
              />
            </div>
            <div className="order-aside"><span>♡</span><span>Dibuat dengan tangan,<br />dikirim dengan doa baik.</span></div>
          </div>
          <form className="order-form" onSubmit={submitOrder}>
            {!receipt ? (
              <>
                <div className="form-heading"><span>01 — DETAIL SELEMPANG</span><span>* wajib diisi</span></div>
                <fieldset>
                  <legend>Pilih warna <span>*</span></legend>
                  <div className="color-options">
                    {colorOptions.map((item) => (
                      <button
                        aria-label={item.name}
                        aria-pressed={color === item.name}
                        className={`color-swatch ${color === item.name ? "is-active" : ""}`}
                        key={item.name}
                        onClick={() => setColor(item.name)}
                        style={{ "--swatch": item.value } as CSSProperties}
                        type="button"
                        title={item.name}
                      />
                    ))}
                    <span className="selected-color">{color}</span>
                  </div>
                </fieldset>
                <div className="form-row">
                  <label><span className="field-label">Nama di selempang <span className="required-mark">*</span></span><input autoComplete="name" maxLength={60} name="graduateName" placeholder="Contoh: Anisa Putri" required /></label>
                  <label><span className="field-label">Gelar / jurusan <span className="required-mark">*</span></span><input maxLength={60} name="degree" placeholder="Contoh: S.Kom." required /></label>
                </div>
                <div className="form-heading customer-heading"><span>02 — DETAIL PEMESAN</span><span>Untuk konfirmasi pesanan</span></div>
                <div className="form-row">
                  <label><span className="field-label">Nama pemesan <span className="required-mark">*</span></span><input autoComplete="name" maxLength={80} name="customerName" placeholder="Nama lengkap" required /></label>
                  <label><span className="field-label">Nomor WhatsApp <span className="required-mark">*</span></span><input autoComplete="tel" maxLength={20} name="whatsapp" placeholder="08xx xxxx xxxx" required type="tel" /></label>
                </div>
                <div className="order-summary">
                  <div><span>{selectedProduct.name} <span className="summary-times">×</span> {quantity}</span><strong>{formatPrice(selectedProduct.price * quantity)}</strong></div>
                  <div className="quantity-control">
                    <span>Jumlah selempang</span>
                    <span className="quantity-buttons">
                      <button aria-label="Kurangi jumlah" onClick={() => setQuantity(Math.max(1, quantity - 1))} type="button">−</button>
                      <span>{quantity}</span>
                      <button aria-label="Tambah jumlah" onClick={() => setQuantity(Math.min(10, quantity + 1))} type="button">+</button>
                    </span>
                  </div>
                </div>
                <label className="consent-label">
                  <input name="dataConsent" required type="checkbox" />
                  <span>Saya setuju detail pesanan dibagikan kepada admin melalui WhatsApp dan, jika terhubung, dicatat di Google Sheets.</span>
                </label>
                <button className="submit-button" disabled={isSubmitting} type="submit">
                  {isSubmitting ? "Menyimpan pesanan..." : "Simpan pesanan"} <span aria-hidden="true">↗</span>
                </button>
                {message && <p aria-live="polite" className="form-message error">{message}</p>}
                <p className="form-footnote">Pesanan hanya diproses setelah kamu menyetujui penggunaan data di atas.</p>
              </>
            ) : (
              <div className="receipt-success" aria-live="polite">
                <div className="eyebrow"><span className="eyebrow-line" />PESANAN TERSIMPAN</div>
                <h3>{receipt.orderCode}</h3>
                <p>{receipt.productName} · {receipt.quantity} selempang · {formatPrice(receipt.totalPrice)}</p>
                <p>Status awal: <strong>{receipt.status}</strong></p>
                <button className="submit-button receipt-download" onClick={downloadReceipt} type="button">
                  Unduh struk PDF <span aria-hidden="true">↓</span>
                </button>
                {receiptPdfError && <p aria-live="polite" className="form-message error">{receiptPdfError}</p>}
              </div>
            )}
            {whatsappUrl && (
              <a className="whatsapp-link" href={whatsappUrl} rel="noopener noreferrer" target="_blank">
                Lanjutkan ke WhatsApp admin <span aria-hidden="true">↗</span>
              </a>
            )}
            {whatsappUrl && <p className="whatsapp-hint">Pesan sudah terisi. Tekan Kirim di WhatsApp untuk mengirimkannya ke admin.</p>}
            {googleSheetsWarning && <p aria-live="polite" className="form-message warning">{googleSheetsWarning}</p>}
          </form>
        </div>
      </dialog>

      <footer className="site-footer" id="tentang">
        <a className="brand footer-brand" href="#beranda">
          <span className="brand-name">anisann<span>.</span></span>
        </a>
        <span>Untuk semua pencapaian yang layak dirayakan.</span>
        <span>© 2026 anisann. studio</span>
      </footer>
    </main>
  );
}
