export const validName = (v: string) => v.trim().length >= 2;
export const validPhone = (v: string) => /^\+?[0-9][0-9 -]{7,17}$/.test(v.trim());

/** Messages for the shared name and phone fields. */
export const contactErrors = (name: string, phone: string) => ({
  name: validName(name) ? undefined : 'Enter the patient’s name',
  phone: validPhone(phone) ? undefined : 'Enter a valid phone number',
});

/** Firebase needs the country code. A plain 10-digit number is taken as Indian. Null when it is not a phone number. */
export function toE164(v: string): string | null {
  const s = v.replace(/[\s()-]/g, '');
  const full = /^0?\d{10}$/.test(s) ? `+91${s.slice(-10)}` : /^91\d{10}$/.test(s) ? `+${s}` : s;
  return /^\+[1-9]\d{7,14}$/.test(full) ? full : null;
}
