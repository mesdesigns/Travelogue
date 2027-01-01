/** JSON with object keys in one fixed order: the server's database hands keys back in its own order, which is not a change. */
export const stableJson = (value: unknown): string =>
  JSON.stringify(value, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]])) : v))
