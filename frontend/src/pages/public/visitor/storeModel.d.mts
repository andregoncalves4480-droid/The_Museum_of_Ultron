import type { CartItem, StoreFilters, StoreProduct } from "./storeTypes";

export const STORE_PAGE_SIZE: number;

export function buildStoreQuery(
  filters?: Partial<StoreFilters>,
  page?: number,
  limit?: number,
): string;

export function addProductToCart(cart: CartItem[], product: StoreProduct): CartItem[];

export function setCartQuantity(
  cart: CartItem[],
  productId: string,
  quantity: number | string | null | undefined,
): CartItem[];

export function removeFromCart(cart: CartItem[], productId: string): CartItem[];

export function calculateCartTotal(cart: CartItem[]): number;
