import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const databasePath = join(process.cwd(), "data", "orders.db");

type DatabaseGlobal = typeof globalThis & {
  anisannDatabase?: DatabaseSync;
};

const globalForDatabase = globalThis as DatabaseGlobal;

function createDatabase() {
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      product_type TEXT NOT NULL,
      color TEXT NOT NULL,
      graduate_name TEXT NOT NULL,
      degree TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      total_price INTEGER NOT NULL,
      data_consent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const orderColumns = database.prepare("PRAGMA table_info(orders)").all();

  if (!orderColumns.some((column) => column.name === "data_consent")) {
    database.exec("ALTER TABLE orders ADD COLUMN data_consent INTEGER NOT NULL DEFAULT 0");
  }

  return database;
}

export const database = globalForDatabase.anisannDatabase ?? createDatabase();
globalForDatabase.anisannDatabase = database;
