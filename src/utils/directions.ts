import type { Activity } from '@/types'
import { safeLink } from './links'

/** A link that already points at a place on a map (Google, Apple or OpenStreetMap), as opposed to a ticket shop or a menu. */
function isMapLink(link: string): boolean {
  const { hostname, pathname } = new URL(link)
  const host = hostname.replace(/^www\./, '')
  if (host === 'maps.app.goo.gl' || host === 'maps.apple.com' || host === 'openstreetmap.org') return true
  if (host === 'goo.gl') return pathname.startsWith('/maps')
  if (/^maps\.google(\.[a-z]{2,3}){1,2}$/.test(host)) return true
  return /^google(\.[a-z]{2,3}){1,2}$/.test(host) && pathname.startsWith('/maps')
}

/** Where "Directions" leads: the activity's own map link, else a map search for its name near the destination. */
export function directionsUrl(activity: Pick<Activity, 'title' | 'link'>, destination: string): string {
  const own = safeLink(activity.link)
  if (own && isMapLink(own)) return own
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${activity.title}, ${destination}`)}`
}
