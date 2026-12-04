// Same rules as the SQL function public.normalize_dish_name (migration 0019): lower-case, remove
// ASCII punctuation, collapse whitespace, trim. Used only as a client-side duplicate hint; the
// server decides.
const ASCII_PUNCTUATION = /[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/g;

export function normalizeDishName(name: string): string {
  return name.toLowerCase().replace(ASCII_PUNCTUATION, '').replace(/\s+/g, ' ').trim();
}
