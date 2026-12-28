import { mem } from './mem';

/* Fingerprint or face instead of the PIN, remembered per device. Like the PIN, it only opens the screen:
   the phone app uses the system prompt, the website uses a passkey kept on this device.
   Pages inside Claude are not allowed to use either, so there it is never offered. */
const OFF = import.meta.env.MODE === 'claude';
const RP = '기도';
const native = async () => ((await import('@capacitor/core')).Capacitor.isNativePlatform() ? (await import('@aparajita/capacitor-biometric-auth')).BiometricAuth : null);
const random = () => crypto.getRandomValues(new Uint8Array(32));
const encode = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const decode = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export const bioOn = () => !OFF && !!mem('bio');
export const bioForget = () => { mem('bio', ''); };

export async function bioAvailable() {
  if (OFF) return false;
  try {
    const app = await native();
    if (app) return (await app.checkBiometry()).isAvailable;
    return !!(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}
/** Asks for a fingerprint or face once and remembers the choice on this device. */
export async function bioEnable() {
  if (OFF) return false;
  try {
    const app = await native();
    if (app) { await app.authenticate({ reason: '지문이나 얼굴로 열기를 켭니다', cancelTitle: '취소' }); mem('bio', 'app'); }
    else {
      const made = await navigator.credentials.create({ publicKey: {
        rp: { name: RP }, user: { id: random(), name: RP, displayName: RP }, challenge: random(),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      } }) as PublicKeyCredential | null;
      if (!made) return false;
      mem('bio', encode(made.rawId));
    }
    return bioOn();
  } catch { return false; }
}
export async function bioUnlock() {
  if (!bioOn()) return false;
  try {
    const app = await native();
    if (app) { await app.authenticate({ reason: '기도 노트를 엽니다', cancelTitle: 'PIN 입력' }); return true; }
    return !!(await navigator.credentials.get({ publicKey: { challenge: random(), userVerification: 'required', allowCredentials: [{ type: 'public-key', id: decode(mem('bio')), transports: ['internal'] }] } }));
  } catch { return false; }
}
export const isApp = async () => !OFF && !!(await native());
