import type { ServiceRequest } from "./api";

const fmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true,
});
export const formatIst = (iso: string) => fmt.format(new Date(iso));

/** yyyy-mm-dd and HH:mm on an India clock. */
export function istParts(d: Date) {
  const s = new Date(d.getTime() + 330 * 60_000).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
}
export const fromIst = (date: string, time: string) => `${date}T${time}:00+05:30`;

export const statusInfo: Record<ServiceRequest["status"], { label: string; cls: string }> = {
  PENDING: { label: "PENDING ADMIN", cls: "bg-warning-bg text-warning" },
  CONFIRMED: { label: "CONFIRMED", cls: "bg-success-bg text-success" },
  DISPATCHED: { label: "DISPATCHED", cls: "bg-sky text-primary" },
  COMPLETED: { label: "COMPLETED", cls: "bg-line text-ink" },
  CANCELLED: { label: "CANCELLED", cls: "bg-danger-bg text-danger" },
};
