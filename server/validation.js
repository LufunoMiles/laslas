import * as XLSX from "xlsx";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function productInput(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const category = typeof body?.category === "string" ? body.category.trim() : "";
  const price = Number(body?.price);
  const stock = Number(body?.stock);
  const rawSpecialPrice = body?.special_price ?? body?.specialPrice;
  const specialPrice = rawSpecialPrice == null || rawSpecialPrice === "" ? null : Number(rawSpecialPrice);
  const rawSpecialStart = body?.special_starts_at ?? body?.specialStartsAt;
  const rawSpecialEnd = body?.special_ends_at ?? body?.specialEndsAt;
  function specialDate(value) {
    if (value == null || value === "") return null;
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new HttpError(400, "Enter valid special start and end dates.");
    return date.toISOString();
  }
  const specialStartsAt = specialDate(rawSpecialStart);
  const specialEndsAt = specialDate(rawSpecialEnd);
  const icon = String(body?.icon || "fa-box");
  let imageUrl = String(body?.image_url ?? body?.imageUrl ?? "").trim();
  if (!name || name.length > 70 || !category || category.length > 70 ||
      !Number.isFinite(price) || price < 0.01 || price > 99999999.99 ||
      (specialPrice !== null && (!Number.isFinite(specialPrice) || specialPrice < 0.01 || specialPrice >= price)) ||
      body?.stock == null || !Number.isInteger(stock) || stock < 0 || stock > 2147483642 ||
      !/^fa-[a-z0-9-]+$/.test(icon) ||
      (specialPrice === null && (specialStartsAt !== null || specialEndsAt !== null)) ||
      (specialStartsAt && specialEndsAt && new Date(specialEndsAt) <= new Date(specialStartsAt))) {
    throw new HttpError(400, "Enter valid product details. A special price must be lower than the regular price with a valid date range.");
  }
  if (imageUrl) {
    try {
      const parsed = new URL(imageUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.href.length > 2048) throw new Error();
      imageUrl = parsed.href;
    } catch {
      throw new HttpError(400, "Use a valid HTTPS image URL.");
    }
  }
  return {
    name, category, price, stock, icon, image_url: imageUrl,
    special_price: specialPrice, special_starts_at: specialStartsAt, special_ends_at: specialEndsAt
  };
}

export function orderInput(body) {
  const customer = typeof body?.customer === "string" ? body.customer.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const validId = value => Number.isInteger(value) && value > 0 && value <= 2147483647;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const items = body?.items;
  const fulfillment = body?.fulfillment;
  const deliveryAddress = typeof body?.deliveryAddress === "string" ? body.deliveryAddress.trim() : "";
  if (!uuid.test(body?.requestId) || !customer || customer.length > 120 || phone.length > 40 ||
      !["Cash", "Card", "Mobile payment", "EFT"].includes(body?.payment) ||
      !["collection", "delivery"].includes(fulfillment) ||
      (fulfillment === "delivery" && (deliveryAddress.length < 5 || deliveryAddress.length > 500)) ||
      (fulfillment === "collection" && deliveryAddress) ||
      !Array.isArray(items) || items.length < 1 || items.length > 100 ||
      !items.every(item => validId(item?.id) && validId(item?.qty) && item.qty <= 10000) ||
      new Set(items.map(item => item.id)).size !== items.length) {
    throw new HttpError(400, "Enter valid customer and basket details.");
  }
  return {
    order_request: body.requestId, customer_name: customer, customer_phone: phone,
    payment_method: body.payment, basket: items.map(({ id, qty }) => ({ id, qty })),
    fulfillment_method: fulfillment, delivery_location: deliveryAddress
  };
}

export function productRequestInput(body) {
  const item = typeof body?.item === "string" ? body.item.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!item || item.length > 140 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "Enter the product you want and a valid email address.");
  }
  return { item, email };
}

export function importProducts(file) {
  if (!file || !/\.(csv|xlsx)$/i.test(file.originalname)) {
    throw new HttpError(400, "Choose a CSV or XLSX file.");
  }
  let rows;
  try {
    const workbook = XLSX.read(file.buffer, { type: "buffer", sheetRows: 502, sheets: 0 });
    rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
  } catch {
    throw new HttpError(400, "The spreadsheet could not be read.");
  }
  if (!rows.length || rows.length > 500) throw new HttpError(400, "Import between 1 and 500 products.");
  return rows.map((row, index) => {
    try {
      return productInput(row);
    } catch (error) {
      throw new HttpError(400, "Data row " + (index + 1) + ": " + error.message);
    }
  });
}
