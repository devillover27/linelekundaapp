export const validName = (v: string) => v.trim().length >= 2;
export const validPhone = (v: string) => /^\+?[0-9][0-9 -]{7,17}$/.test(v.trim());

/** Messages for the shared name and phone fields. */
export const contactErrors = (name: string, phone: string) => ({
  name: validName(name) ? undefined : 'Enter the patient’s name',
  phone: validPhone(phone) ? undefined : 'Enter a valid phone number',
});
