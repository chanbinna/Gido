import type { Pin } from '../types';

/* A screen lock against people picking up the device. The account login is what protects the data itself. */
export const DEFAULT_PIN = '0000';
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

async function hash(pin: string, salt: string) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 200_000 }, key, 256));
}
export async function makePin(pin: string): Promise<Pin> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await hash(pin, salt) };
}
export const checkPin = async (pin: string, saved: Pin | null) => (saved ? (await hash(pin, saved.salt)) === saved.hash : pin === DEFAULT_PIN);
