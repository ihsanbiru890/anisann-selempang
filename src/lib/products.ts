export const products = {
  satin: {
    id: "satin",
    name: "Selempang Satin",
    description: "Satin halus dengan kilau elegan untuk hari wisuda.",
    image: "/products/satin.jpg",
    price: 150000,
    tag: "",
  },
  sekolah: {
    id: "sekolah",
    name: "Selempang Sekolah",
    description: "Selempang identitas sekolah dengan detail bordir.",
    image: "/products/sekolah.jpg",
    price: 125000,
    tag: "",
  },
  tni: {
    id: "tni",
    name: "Selempang TNI",
    description: "Tampilan formal dengan detail khas dan finishing rapi.",
    image: "/products/tni.jpg",
    price: 200000,
    tag: "",
  },
  custom: {
    id: "custom",
    name: "Selempang Custom",
    description: "Desain personal dengan nama, gelar, dan detail pilihanmu.",
    image: "/products/custom.jpg",
    price: 225000,
    tag: "Bisa Custom",
  },
  premium2: {
    id: "premium2",
    name: "Selempang Premium 2",
    description: "Kain premium dengan detail bordir yang lebih eksklusif.",
    image: "/products/premium-2.jpg",
    price: 275000,
    tag: "Premium",
  },
  premium1: {
    id: "premium1",
    name: "Selempang Premium 1",
    description: "Bordir personal dan finishing elegan untuk momen istimewa.",
    image: "/products/premium-1.jpg",
    price: 250000,
    tag: "Premium",
  },
  "bolak-balik": {
    id: "bolak-balik",
    name: "Selempang Wisuda Bolak-Balik",
    description: "Dua sisi selempang untuk tampilan yang lebih fleksibel.",
    image: "/products/bolak-balik.jpg",
    price: 225000,
    tag: "",
  },
  arab: {
    id: "arab",
    name: "Selempang Arab",
    description: "Desain kaligrafi Arab dengan tampilan yang elegan.",
    image: "/products/arab.jpg",
    price: 200000,
    tag: "",
  },
  bludru: {
    id: "bludru",
    name: "Selempang Bludru",
    description: "Tekstur bludru lembut dengan kesan mewah.",
    image: "/products/bludru.jpg",
    price: 225000,
    tag: "",
  },
} as const;

export type ProductType = keyof typeof products;

export const colorOptions = [
  { name: "Dusty Rose", value: "#c78088" },
  { name: "Maroon", value: "#702f3c" },
  { name: "Sage", value: "#879783" },
  { name: "Cream", value: "#e5d7b8" },
  { name: "Navy", value: "#38475e" },
  { name: "Hitam", value: "#343235" },
] as const;

export type ProductColor = (typeof colorOptions)[number]["name"];

export function isProductType(value: unknown): value is ProductType {
  return typeof value === "string" && Object.hasOwn(products, value);
}

export function isProductColor(value: unknown): value is ProductColor {
  return typeof value === "string" && colorOptions.some((color) => color.name === value);
}
