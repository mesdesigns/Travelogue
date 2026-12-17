export const uid = (): string =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)

/** Default 3-letter badge from a destination name: "Paris" → "PAR". */
export function codeFromDestination(name: string): string {
  const letters = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z]/g, '').toUpperCase()
  return (letters.slice(0, 3) || 'TRP').padEnd(3, 'X')
}
