/**
 * Which connection this is, where the browser can tell (Android Chrome). Safari on iPhone and desktop browsers cannot,
 * so "Wi-Fi only" is not offered there: a switch that cannot work must not be shown.
 */
type Connection = EventTarget & { type?: string }
export const connection = (): Connection | undefined => (navigator as Navigator & { connection?: Connection }).connection
export const canTellConnection = () => !!connection()?.type
export const onMobileData = () => connection()?.type === 'cellular'
