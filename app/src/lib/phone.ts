import { COUNTRIES } from './countries';
import type { Country } from './form-api';

export const countryByIso = (iso: string): Country | undefined => COUNTRIES.find((c) => c.iso === iso);

/** "+4915112345678" → { iso: 'DE', number: '15112345678' }, to fill in a form. Unknown → India, empty. */
export function splitPhone(phone: string | null | undefined): { iso: string; number: string } {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return { iso: deviceCountry(), number: '' };
  // several countries share +1, +7 …: prefer the main one, then the first whose length fits
  const main: Record<string, string> = { 1: 'US', 7: 'RU', 44: 'GB', 39: 'IT', 47: 'NO', 61: 'AU', 212: 'MA', 262: 'RE', 358: 'FI', 590: 'GP', 599: 'CW' };
  for (let len = 4; len >= 1; len--) {
    const code = digits.slice(0, len);
    const rest = digits.slice(len);
    const fits = COUNTRIES.filter((c) => String(c.code) === code && rest.length >= Math.min(4, c.min) && rest.length <= Math.max(c.max, 4));
    const hit = fits.find((c) => c.iso === main[code]) ?? fits[0];
    if (hit) return { iso: hit.iso, number: rest };
  }
  return { iso: 'IN', number: '' };
}

/** Country of the phone's region setting, e.g. "hi-IN" → IN. Used only as the starting choice in the country list. */
export function deviceCountry(): string {
  try {
    const region = Intl.DateTimeFormat().resolvedOptions().locale.split('-').find((p, i) => i > 0 && /^[A-Z]{2}$/.test(p));
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IN';
    if (region && countryByIso(region)) return region;
  } catch {
    // no Intl on this phone
  }
  return 'IN';
}
