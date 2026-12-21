import { MenuAddonOption, MenuVariantOption } from '@/types/database';

export function sanitizeVariants(raw: unknown): MenuVariantOption[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: MenuVariantOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = String(rec.name ?? '').trim().slice(0, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const delta = Number(rec.price_delta ?? 0);
    result.push({
      name,
      price_delta: Number.isFinite(delta) ? Math.round(delta) : 0,
    });
  }
  return result.slice(0, 12);
}

export function sanitizeAddons(raw: unknown): MenuAddonOption[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: MenuAddonOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = String(rec.name ?? '').trim().slice(0, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const price = Number(rec.price ?? 0);
    result.push({
      name,
      price: Number.isFinite(price) && price >= 0 ? Math.round(price) : 0,
    });
  }
  return result.slice(0, 12);
}

export function parseNullableStock(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.round(n));
}

export function formatVariantLabel(
  variantName?: string | null,
  addonNames?: string[]
): string | null {
  const cleanVar = (variantName ?? '').trim();
  const cleanAddons = (addonNames ?? []).map((a) => a.trim()).filter(Boolean);
  if (cleanVar && cleanAddons.length > 0) {
    return `${cleanVar} • ${cleanAddons.join(', ')}`;
  }
  if (cleanVar) return cleanVar;
  if (cleanAddons.length > 0) return cleanAddons.join(', ');
  return null;
}

export function sanitizeTableParam(raw: string | null): string {
  if (!raw) return '';
  return raw.replace(/[^a-zA-Z0-9\s\-_./]/g, '').trim().slice(0, 30);
}

export function resolveMenuVariantSelection(
  menu: {
    id: number;
    price: number;
    variants?: MenuVariantOption[];
    addons?: MenuAddonOption[];
  },
  variantName: string | null,
  addonNames: string[]
) {
  const cleanVariant = variantName?.trim() || null;
  const cleanAddons = [...new Set(addonNames.map((a) => a.trim()).filter(Boolean))];
  const variantDelta =
    (menu.variants ?? []).find((v) => v.name === cleanVariant)?.price_delta ?? 0;
  const addonSum = cleanAddons.reduce((sum, name) => {
    const found = (menu.addons ?? []).find((a) => a.name === name);
    return sum + (found?.price ?? 0);
  }, 0);
  const sortedAddons = [...cleanAddons].sort();
  return {
    cartKey: `${menu.id}::${cleanVariant ?? ''}::${sortedAddons.join('|')}`,
    unitPrice: Math.max(0, menu.price + variantDelta + addonSum),
    variantLabel: formatVariantLabel(cleanVariant, cleanAddons),
    variantName: cleanVariant,
    addonNames: cleanAddons,
  };
}
