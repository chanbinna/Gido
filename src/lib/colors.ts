import type { CSSProperties } from 'react';

/** Stored colour id -> colour on screen. Keep the ids: saved tabs use them. */
export const COLORS: Record<string, string> = { '#c23a45': '#ff375f', '#2f7fb0': '#0a84ff', '#4b8f55': '#30b350', '#8f5cc0': '#af52de', '#cf7d1c': '#ff9500', '#1f8f8a': '#00a7b5', '#d4609a': '#ff6fae', '#8b6f5c': '#a2845e' };
export const COLOR_IDS = Object.keys(COLORS);
export const colorOf = (id?: string) => (id && COLORS[id]) || '#8e8e93';
export const cssColor = (value: string) => ({ '--c': value }) as CSSProperties;
