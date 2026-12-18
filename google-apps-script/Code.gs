const STATUS_COLUMN = 12;
const INITIAL_STATUS = "Sedang diproses";
const ORDER_STATUSES = [
  "Pesanan diterima",
  "Sedang diproses",
  "Siap dikirim",
  "Dalam pengiriman",
  "Selesai",
  "Dibatalkan",
];
const ORDER_HEADERS = [
  "Kode Pesanan",
  "Waktu",
  "Produk",
  "Warna",
  "Nama Wisudawan",
  "Gelar",
  "Nama Pemesan",
  "WhatsApp Pemesan",
  "Jumlah",
  "Harga Satuan",
  "Total",
  "Status",
];

function doPost(event) {
  try {
    const properties = PropertiesService.getScriptProperties();
    const body = JSON.parse(event.postData.contents || "{}");
    const expectedSecret = properties.getProperty("WEBHOOK_SECRET");

    if (!expectedSecret || body.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: "Unauthorized request." });
    }

    if (body.action === "track") {
      return trackOrder(body.orderCode, properties);
    }

    const order = body.order;

    if (!isValidOrder(order)) {
      return jsonResponse({ ok: false, error: "Invalid order data." });
    }

    const sheet = getOrderSheet(properties);
    ensureStatusColumn(sheet);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);

    try {
      sheet.appendRow([
        order.orderCode,
        order.createdAt,
        order.productName,
        order.color,
        order.graduateName,
        order.degree,
        order.customerName,
        order.customerWhatsapp,
        order.quantity,
        order.unitPrice,
        order.totalPrice,
        INITIAL_STATUS,
      ]);
      setStatusValidation(sheet, sheet.getLastRow(), 1);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: "Unable to process the request." });
  }
}

function getOrderSheet(properties) {
  const spreadsheetId = properties.getProperty("SPREADSHEET_ID");
  const sheetName = properties.getProperty("SHEET_NAME") || "Pesanan";

  if (!spreadsheetId) {
    throw new Error("SPREADSHEET_ID script property is missing.");
  }

  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(sheetName);

  if (!sheet) {
    throw new Error(`Sheet tab "${sheetName}" does not exist.`);
  }

  return sheet;
}

function ensureStatusColumn(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ORDER_HEADERS);
    return;
  }

  const statusHeader = sheet.getRange(1, STATUS_COLUMN).getDisplayValue().trim();

  if (!statusHeader) {
    sheet.getRange(1, STATUS_COLUMN).setValue("Status");
    setStatusValidation(sheet, 2, sheet.getLastRow() - 1);
  } else if (statusHeader !== "Status") {
    throw new Error('Column 12 must have the header "Status".');
  }
}

function setStatusValidation(sheet, startRow, rowCount) {
  if (rowCount > 0) {
    const validation = SpreadsheetApp.newDataValidation()
      .requireValueInList(ORDER_STATUSES, true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(startRow, STATUS_COLUMN, rowCount, 1).setDataValidation(validation);
  }
}

function trackOrder(orderCode, properties) {
  if (typeof orderCode !== "string" || !/^AN-[0-9A-F]{8,12}$/.test(orderCode)) {
    return jsonResponse({ ok: false, error: "Invalid order code." });
  }

  const sheet = getOrderSheet(properties);
  ensureStatusColumn(sheet);
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return jsonResponse({ ok: true, found: false });
  }

  const match = sheet
    .getRange(2, 1, lastRow - 1, 1)
    .createTextFinder(orderCode)
    .matchEntireCell(true)
    .matchCase(true)
    .findNext();

  if (!match) {
    return jsonResponse({ ok: true, found: false });
  }

  const values = sheet.getRange(match.getRow(), 1, 1, STATUS_COLUMN).getValues()[0];
  const createdAt = values[1] instanceof Date ? values[1].toISOString() : String(values[1] || "");

  return jsonResponse({
    ok: true,
    found: true,
    orderCode: String(values[0]),
    productName: String(values[2]),
    createdAt,
    quantity: Number(values[8]),
    totalPrice: Number(values[10]),
    status: String(values[STATUS_COLUMN - 1] || INITIAL_STATUS),
  });
}

function isValidOrder(order) {
  return Boolean(
    order &&
    typeof order.orderCode === "string" &&
    typeof order.createdAt === "string" &&
    typeof order.productName === "string" &&
    typeof order.color === "string" &&
    typeof order.graduateName === "string" &&
    typeof order.degree === "string" &&
    typeof order.customerName === "string" &&
    typeof order.customerWhatsapp === "string" &&
    Number.isInteger(order.quantity) &&
    order.quantity > 0 &&
    Number.isFinite(order.unitPrice) &&
    Number.isFinite(order.totalPrice)
  );
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
