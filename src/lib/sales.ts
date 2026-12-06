export type ProductSaleType = "exchange" | "new" | "refill" | "accessory";
export type SaleType = ProductSaleType | "charge";

/** UI mode of the New Sale screen. */
export type SaleMode = "purchase" | "refill";

export const SALE_TYPE_LABEL: Record<SaleType, string> = {
  exchange: "Exchange",
  new: "New cylinder + deposit",
  refill: "Refill only",
  accessory: "Accessory",
  charge: "Extra charge",
};

export const CYLINDER_TYPES: ProductSaleType[] = ["exchange", "new", "refill"];

export type Product = {
  id: string;
  name: string;
  kind: "cylinder" | "accessory";
  size_kg: number | null;
  price: number;
  deposit: number;
  stock_full: number;
  stock_empty: number;
  category_id: string | null;
};

export type Category = { id: string; name: string };
export type Charge = { id: string; name: string; default_price: number };

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Refills use the customer's own cylinder and extra charges have no stock. */
export const consumesStock = (t: SaleType) =>
  t === "exchange" || t === "new" || t === "accessory";

/** Preview only. The database function recomputes the real total. */
export function lineTotal(
  p: Pick<Product, "price" | "deposit">,
  t: SaleType,
  qty: number,
) {
  return round2(qty * (p.price + (t === "new" ? p.deposit : 0)));
}

/** Swapped cylinders must be the same size. Brand may differ. */
export function canExchange(
  released: Pick<Product, "size_kg">,
  returned: Pick<Product, "size_kg">,
) {
  return released.size_kg !== null && released.size_kg === returned.size_kg;
}