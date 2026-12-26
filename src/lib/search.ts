/** Collapse case, spacing, and punctuation so "v-v", "VV", and "vv" match. */
export function normalizeSearch(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function matchesSearch(haystack: string, query: string) {
  const needle = normalizeSearch(query);
  if (!needle) return true;
  return normalizeSearch(haystack).includes(needle);
}
