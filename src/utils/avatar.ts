/** The profile picture: a photo the person chose, already cropped and shrunk (see `utils/avatarCrop.ts`). `null` = no photo yet. */
export interface Avatar { image: string | null }

/** Side of the stored square picture, in pixels. Big enough for the largest place it is shown (94px at 2x, with room to spare). */
export const AVATAR_SIZE = 256
/** Longest stored picture (data URL characters). It syncs inside the settings and goes to the partner, so it stays small. */
export const AVATAR_MAX_CHARS = 120_000
export const DEFAULT_AVATAR: Avatar = { image: null }

/** A picture we produced ourselves: a small base64 image data URL. Anything else (a link, a script, an oversized blob) is rejected. */
export const isAvatarImage = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= AVATAR_MAX_CHARS && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)

/** Any stored value -> a valid avatar (older icon avatars and anything malformed become "no photo", never throw). */
export function parseAvatar(raw: unknown): Avatar {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Avatar>
  return { image: isAvatarImage(o.image) ? o.image : null }
}

/** Short fingerprint of a picture, to remember which one the server already has without keeping a second copy. */
export function imageFingerprint(image: string | null): string {
  if (!image) return ''
  let h = 5381
  for (let i = 0; i < image.length; i++) h = ((h << 5) + h + image.charCodeAt(i)) | 0
  return `${image.length}:${(h >>> 0).toString(36)}`
}

/** The letter shown while there is no photo: the first letter of the name (or of the sign-in address). */
export const avatarInitial = (name: string | undefined, fallback?: string): string => (name?.trim() || fallback?.trim() || '').slice(0, 1).toUpperCase()

export const DISPLAY_NAME_MAX = 40
/** The name as it is stored: trimmed, control characters removed, one line, at most 40 characters. */
export const cleanDisplayName = (raw: unknown): string =>
  typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DISPLAY_NAME_MAX) : ''

/** The rounded shape from the Figma profile card (94 x 94). */
export const AVATAR_SHAPE_PATH = 'M38.2995 10.705C38.7316 10.3523 38.9476 10.176 39.1448 10.0271C43.7915 6.51935 50.2084 6.51935 54.8551 10.0271C55.0523 10.176 55.2684 10.3523 55.7005 10.705C55.8933 10.8625 55.9898 10.9412 56.0852 11.0161C58.2719 12.7342 60.953 13.7079 63.7351 13.7941C63.8564 13.7979 63.981 13.7995 64.2302 13.8025C64.7884 13.8095 65.0675 13.8129 65.3145 13.8254C71.134 14.1183 76.0496 18.2337 77.3493 23.9009C77.4045 24.1414 77.4564 24.415 77.5601 24.9623C77.6065 25.2066 77.6296 25.3288 77.6544 25.4474C78.2227 28.1659 79.6493 30.6312 81.7248 32.4816C81.8154 32.5623 81.9098 32.6434 82.0987 32.8055C82.5219 33.1688 82.7335 33.3505 82.9147 33.5184C87.1838 37.475 88.2981 43.7801 85.6427 48.955C85.53 49.1746 85.3935 49.4175 85.1204 49.9033C84.9985 50.1202 84.9375 50.2286 84.8801 50.3353C83.564 52.7823 83.0685 55.5858 83.4664 58.3343C83.4838 58.4542 83.5039 58.5769 83.5441 58.8223C83.6342 59.372 83.6793 59.6468 83.7099 59.8917C84.4313 65.6606 81.2228 71.2052 75.8547 73.4663C75.6269 73.5623 75.3658 73.6608 74.8436 73.8578C74.6105 73.9457 74.494 73.9897 74.3812 74.0346C71.7966 75.0651 69.6109 76.8949 68.145 79.2556C68.081 79.3586 68.0174 79.4655 67.8901 79.6792C67.605 80.1581 67.4625 80.3975 67.3282 80.6047C64.1641 85.4866 58.1342 87.6763 52.5653 85.9658C52.3289 85.8932 52.0655 85.8012 51.5385 85.6172C51.3033 85.5351 51.1857 85.494 51.0704 85.4562C48.4266 84.5879 45.5734 84.5879 42.9295 85.4562C42.8142 85.494 42.6966 85.5351 42.4614 85.6172C41.9345 85.8012 41.671 85.8932 41.4346 85.9658C35.8657 87.6763 29.8358 85.4866 26.6718 80.6047C26.5375 80.3975 26.3949 80.1581 26.1098 79.6792C25.9825 79.4655 25.9189 79.3586 25.855 79.2556C24.389 76.8949 22.2034 75.0651 19.6187 74.0346C19.506 73.9897 19.3894 73.9457 19.1563 73.8578C18.6341 73.6608 18.373 73.5623 18.1452 73.4663C12.7771 71.2052 9.56869 65.6606 10.29 59.8917C10.3207 59.6468 10.3657 59.372 10.4558 58.8223C10.496 58.5769 10.5161 58.4542 10.5335 58.3343C10.9314 55.5858 10.436 52.7823 9.11985 50.3353C9.06245 50.2286 9.00149 50.1202 8.87958 49.9033C8.60647 49.4175 8.46992 49.1746 8.35722 48.955C5.70181 43.7801 6.81609 37.475 11.0853 33.5184C11.2665 33.3505 11.4781 33.1688 11.9012 32.8055C12.0901 32.6434 12.1846 32.5623 12.2751 32.4816C14.3507 30.6312 15.7773 28.1659 16.3455 25.4474C16.3703 25.3288 16.3935 25.2066 16.4398 24.9623C16.5436 24.415 16.5955 24.1414 16.6506 23.9008C17.9503 18.2337 22.866 14.1183 28.6854 13.8254C28.9324 13.8129 29.2115 13.8095 29.7697 13.8025C30.0189 13.7995 30.1435 13.7979 30.2649 13.7941C33.0469 13.7079 35.728 12.7342 37.9148 11.0161C38.0101 10.9412 38.1066 10.8625 38.2995 10.705Z'
