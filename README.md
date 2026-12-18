# anisann. — Selempang Wisuda Personal

Website katalog dan pemesanan selempang wisuda menggunakan Next.js, React, dan Supabase.

## Menjalankan proyek

Gunakan Node.js 22.5 atau lebih baru. Siapkan Supabase dengan menjalankan `supabase/schema.sql` melalui **Supabase Dashboard → SQL Editor**, lalu isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di `.env.local`.

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Pesanan disimpan di tabel `public.orders` pada Supabase. Kunci server Supabase tidak boleh diberi prefix `NEXT_PUBLIC_` atau dikirim ke browser.

## Produk awal

Harga berikut adalah harga contoh dan dapat disesuaikan di `src/lib/products.ts`:

- Selempang Satin — Rp150.000
- Selempang Sekolah — Rp125.000
- Selempang TNI — Rp200.000
- Selempang Custom — Rp225.000
- Selempang Premium 2 — Rp275.000
- Selempang Premium 1 — Rp250.000
- Selempang Wisuda Bolak-Balik — Rp225.000
- Selempang Arab — Rp200.000
- Selempang Bludru — Rp225.000

Foto produk berada di `public/products/`. Pilihan warna pemesanan: Dusty Rose, Maroon, Sage, Cream, Navy, dan Hitam.

## Integrasi pesanan

Setelah formulir disimpan, website menyimpan pesanan di Supabase dan menyiapkan tautan WhatsApp langsung ke admin `6282199837385` dengan detail pesanan terisi. Pelanggan membuka tautan tersebut lalu menekan **Kirim** di WhatsApp; pengiriman tautan ini tidak memerlukan Meta API.

### Supabase

1. Salin `.env.example` menjadi `.env.local`.
2. Dari pengaturan API project Supabase, salin Project URL ke `SUPABASE_URL` dan kunci server (service role/secret key) ke `SUPABASE_SERVICE_ROLE_KEY`.
3. Jalankan `supabase/schema.sql` melalui **SQL Editor** Supabase.
4. Di Vercel, atur kedua environment variable tersebut untuk environment yang digunakan, lalu deploy ulang. Jangan memasukkan service role key ke variabel `NEXT_PUBLIC_*`.
5. Restart server lokal setelah mengubah `.env.local`.

### Google Sheets untuk status pesanan

1. Isi `GOOGLE_APPS_SCRIPT_URL` dan `GOOGLE_APPS_SCRIPT_SECRET` di `.env.local`.
2. Salin isi terbaru `google-apps-script/Code.gs` ke project Apps Script. Atur Script Properties `SPREADSHEET_ID`, `SHEET_NAME` (default `Pesanan`), dan `WEBHOOK_SECRET`.
3. Siapkan header tab dengan urutan: Kode Pesanan, Waktu, Produk, Warna, Nama Wisudawan, Gelar, Nama Pemesan, WhatsApp Pemesan, Jumlah, Harga Satuan, Total, Status. Jika tab lama baru memiliki 11 kolom, script akan menambahkan header `Status`.
4. Deploy sebagai Web App yang berjalan sebagai pemilik script dan dapat diakses oleh siapa pun. Setelah mengubah script, edit deployment yang digunakan dan deploy versi baru. Jika URL berubah, perbarui `GOOGLE_APPS_SCRIPT_URL`.
5. Atur `GOOGLE_APPS_SCRIPT_URL` dan `GOOGLE_APPS_SCRIPT_SECRET` di Vercel, lalu deploy ulang.

Jika Google Sheets gagal diperbarui, pesanan tetap tersimpan di Supabase. Setelah pesanan berhasil, pelanggan dapat mengunduh struk PDF berisi ID dan memasukkan ID itu di bagian **Lacak pesanan**. Admin memperbarui kolom `Status` di Google Sheets dengan pilihan: Pesanan diterima, Sedang diproses, Siap dikirim, Dalam pengiriman, Selesai, atau Dibatalkan.
# anisann-selempang
