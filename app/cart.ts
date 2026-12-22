import catalog from './colores.json' with { type: 'json' };
import { variants } from './lamparas.ts';

export const CART_LIMIT = 10;
export const CART_STORAGE_KEY = 'f-francisca-cart-v1';
export type CartSelection = { variantId: string; codes: string[] };
export type CartEntry = CartSelection & { id: string };
export type CartProduct = {
  variant: (typeof variants)[number];
  tones: (typeof catalog.colores)[number][];
};

export function resolveCart(items: unknown): CartProduct[] | null {
  if (!Array.isArray(items) || !items.length || items.length > CART_LIMIT) return null;
  const products: CartProduct[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || typeof item.variantId !== 'string' ||
        !Array.isArray(item.codes) || !item.codes.length || item.codes.length > 12 ||
        new Set(item.codes).size !== item.codes.length) return null;
    const variant = variants.find(v => v.id === item.variantId);
    const tones = item.codes.map((code: unknown) => catalog.colores.find(t => t.codigo === code && t.disponible));
    if (!variant || tones.some((t: (typeof catalog.colores)[number] | undefined) => !t)) return null;
    products.push({ variant, tones: tones as CartProduct['tones'] });
  }
  return products;
}

export function readCart(): CartEntry[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw) || !resolveCart(raw) ||
        raw.some(item => typeof item.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(item.id)) ||
        new Set(raw.map(item => item.id)).size !== raw.length) return [];
    return raw as CartEntry[];
  } catch { return []; }
}

export function saveCart(items: CartEntry[]) {
  try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items)); } catch { /* storage unavailable */ }
}
