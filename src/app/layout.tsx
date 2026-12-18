import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "anisann. | Selempang Wisuda Personal",
  description:
    "Selempang wisuda personal dari anisann. Pilih bahan, warna, nama, dan gelar untuk hari spesialmu.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
