/** Small things remembered on this device only. */
export function mem(key: string, value?: string) {
  try { if (value === undefined) return localStorage.getItem('gido.' + key) ?? ''; localStorage.setItem('gido.' + key, value); } catch { /* storage can be off */ }
  return '';
}
