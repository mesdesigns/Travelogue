/**
 * Cloud sync settings, baked in at build time (GitHub repository variables SUPABASE_URL and SUPABASE_ANON_KEY,
 * or a local .env.local). The anon key is public by design: what a person can read or write is limited by the
 * row-level security policies in supabase/schema.sql, not by hiding the key.
 * Without both values the app keeps working fully offline on one device.
 */
const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '')
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

import { isSandbox } from '@/utils/mode'

/** Never enabled in the test sandbox: it must not talk to the real server. */
export const cloud = { url, anonKey, enabled: !isSandbox && /^https?:\/\//.test(url) && anonKey.length > 0 } as const
