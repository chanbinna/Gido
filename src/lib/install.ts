import { useSyncExternalStore } from 'react';

/* Android and desktop Chrome offer installing through this event; it fires once, soon after the page opens,
   so it is caught here at start and kept for the button in settings. */
type InstallEvent = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> };
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const put = (e: InstallEvent | null) => { offer = e; listeners.forEach(f => f()); };

if (import.meta.env.MODE !== 'claude') {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); put(e as InstallEvent); });
  addEventListener('appinstalled', () => put(null));
}
export const useInstall = () => useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => !!offer);
export async function install() { const e = offer; put(null); await e?.prompt(); } // an offer can be used only once
/** iPhone and iPad have no install event; there the Share menu does it. */
export const iosHint = () => import.meta.env.MODE !== 'claude' && /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches && !('Capacitor' in window);
