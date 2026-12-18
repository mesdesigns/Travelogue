// Booklet spines on the profile card's bookshelf (Figma passport-profile-card / bookshelf).
// Heights vary like real books but are derived from the trip id, so a spine never changes between visits.
export const SPINE_MIN = 48
export const SPINE_MAX = 66

export function spineHeight(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return SPINE_MIN + 2 * (h % ((SPINE_MAX - SPINE_MIN) / 2 + 1))
}
