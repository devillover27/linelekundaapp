import type { ServiceRequest } from '@/api/client';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Clinic times are always shown in India time, whatever the phone is set to. */
export function formatIst(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  const h = d.getUTCHours();
  const time = `${String(h % 12 || 12).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} (${time})`;
}

export function placeOf(r: Pick<ServiceRequest, 'kind' | 'address'>): string {
  if (r.kind === 'PHYSIO') return 'Home Visit (Physiotherapy)';
  if (r.kind === 'LAB') return 'Home Visit (Lab Pickup)';
  if (r.kind === 'AMBULANCE') return r.address;
  return 'Linelekunda Speciality Clinic';
}

/** The date and time picked on the phone's own calendar and clock, taken as India time. */
export const pickedToIst = (d: Date) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) - 330 * 60_000).toISOString();
