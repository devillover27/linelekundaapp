"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, CircleCheck, Siren } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Button, Card, ErrorNote, Input, inputClass, Label, PageHeader, Pill, StatusPill } from "@/components/ui";
import { call, get, type Ambulance, type Doctor, type ServiceRequest } from "@/lib/api";
import { formatIst, fromIst, istParts } from "@/lib/format";

const SLOTS = Array.from({ length: 24 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const show = (t: string) => { const h = +t.slice(0, 2); return `${String(h % 12 || 12).padStart(2, "0")}${t.slice(2)} ${h < 12 ? "AM" : "PM"}`; };

const Item = ({ label, danger, children }: { label: string; danger?: boolean; children: ReactNode }) =>
  children ? <div className="border-t border-line pt-3"><dt className="text-xs text-muted">{label}</dt><dd className={clsx("whitespace-pre-wrap break-words text-sm font-medium", danger && "text-danger")}>{children}</dd></div> : null;

function Choice({ on, off, red, title, sub, pill, pillCls, onPick }: { on: boolean; off: boolean; red?: boolean; title: string; sub: string; pill: string; pillCls: string; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} disabled={off} onClick={onPick}
      className={clsx("rounded-xl border-2 p-3.5 text-left disabled:opacity-60", on ? (red ? "border-danger bg-field" : "border-action bg-field") : "border-line")}>
      <span className="flex items-start justify-between gap-2"><b className="font-semibold">{title}</b><Pill className={pillCls}>{pill}</Pill></span>
      <span className="mt-1 block text-xs text-muted">{sub}</span>
    </button>
  );
}

function useAct(r: ServiceRequest, path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: object) => call<ServiceRequest>("POST", `/api/admin/requests/${r.id}/${path}`, body),
    onSuccess: (next) => qc.setQueryData(["request", r.id], next),
    onSettled: () => void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" }),
  });
}

function Assign({ r }: { r: ServiceRequest }) {
  const isDoctor = r.kind === "DOCTOR";
  // Starts from the confirmed time, or else the time the patient asked for.
  const known = r.scheduled_at ?? r.preferred_at;
  const start = istParts(known ? new Date(known) : new Date(Date.now() + 86_400_000));
  const [date, setDate] = useState(start.date);
  // Doctors work in half-hour slots, and only equal times count as a double booking.
  const slot = isDoctor && !r.scheduled_at ? `${start.time.slice(0, 2)}:${+start.time.slice(3) < 30 ? "00" : "30"}` : start.time;
  const [time, setTime] = useState(known ? slot : "10:00");
  const [doctor, setDoctor] = useState(r.doctor_id ?? "");
  const [person, setPerson] = useState(isDoctor ? "" : r.assignee);
  const at = date ? fromIst(date, time) : "";
  const doctors = useQuery({
    queryKey: ["doctors", at, r.id], enabled: isDoctor && !!at,
    queryFn: () => get<Doctor[]>(`/api/admin/doctors?${new URLSearchParams({ at, request_id: r.id })}`),
  });
  const act = useAct(r, "assign");
  const picked = doctors.data?.find((d) => d.id === doctor);
  const ready = at && (isDoctor ? picked?.available : person.trim());
  const slots = SLOTS.includes(time) ? SLOTS : [time, ...SLOTS];
  return (
    <Card>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); act.mutate(isDoctor ? { doctor_id: doctor, scheduled_at: at } : { assignee: person.trim(), scheduled_at: at }); }}>
        <div><h2 className="text-base">{isDoctor ? "Select Clinic Doctor" : "Schedule This Visit"}</h2><p className="text-xs text-muted">{isDoctor ? "Doctors already booked at the chosen time cannot be picked." : "Choose who will handle it and when."}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Confirmed Date" type="date" required value={date} min={istParts(new Date()).date} onChange={(e) => setDate(e.target.value)} />
          <Label label="Confirmed Time Slot"><select value={time} onChange={(e) => setTime(e.target.value)} className={inputClass}>{slots.map((t) => <option key={t} value={t}>{show(t)}</option>)}</select></Label>
        </div>
        {isDoctor ? (
          <div role="radiogroup" aria-label="Doctor" className="grid gap-3 sm:grid-cols-2">
            {doctors.data?.filter((d) => d.active).map((d) => (
              <Choice key={d.id} on={doctor === d.id && !!d.available} off={!d.available} title={d.name} sub={[d.specialty, d.room].filter(Boolean).join(" · ")} pill={d.available ? "AVAILABLE" : "BOOKED"} pillCls={d.available ? "bg-success-bg text-success" : "bg-warning-bg text-warning"} onPick={() => setDoctor(d.id)} />
            ))}
          </div>
        ) : <Input label="Assigned Specialist or Team" required value={person} maxLength={160} onChange={(e) => setPerson(e.target.value)} />}
        <ErrorNote error={act.error ?? doctors.error} />
        {act.isSuccess ? <p role="status" className="rounded-lg bg-success-bg px-3 py-2.5 text-sm text-success">Confirmed.{r.user_id ? " The patient has been notified in the app." : " This patient has no app account, so please call them."}</p> : null}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Link href="/" className="rounded-lg bg-tint px-4 py-2.5 text-sm font-semibold text-navy">Back</Link>
          <Button type="submit" busy={act.isPending} disabled={!ready}><CircleCheck size={16} aria-hidden /> Confirm & Notify Patient</Button>
        </div>
      </form>
    </Card>
  );
}

function Dispatch({ r }: { r: ServiceRequest }) {
  const [unit, setUnit] = useState("");
  const [note, setNote] = useState("");
  const units = useQuery({ queryKey: ["ambulances"], queryFn: () => get<Ambulance[]>("/api/admin/ambulances"), refetchInterval: 5_000 });
  const act = useAct(r, "dispatch");
  const ok = units.data?.some((u) => u.id === unit && u.available);
  return (
    <Card>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); act.mutate({ ambulance_id: unit, instructions: note }); }}>
        <div><h2 className="text-base">Select Available Ambulance Unit</h2><p className="text-xs text-muted">Units already on a call cannot be picked.</p></div>
        <div role="radiogroup" aria-label="Ambulance unit" className="grid gap-3 sm:grid-cols-2">
          {units.data?.filter((u) => u.active).map((u) => (
            <Choice key={u.id} red on={unit === u.id && !!u.available} off={!u.available} title={u.name} sub={`Driver: ${u.driver || "–"} · Paramedic: ${u.paramedic || "–"}`} pill={u.available ? `${u.eta_minutes} MIN AWAY` : "ON A CALL"} pillCls={u.available ? "bg-success-bg text-success" : "bg-warning-bg text-warning"} onPick={() => setUnit(u.id)} />
          ))}
        </div>
        <Label label="Dispatch Instructions for Crew"><textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: prepare cardiac monitor and oxygen. Call the patient on arrival." className={inputClass} /></Label>
        <ErrorNote error={act.error ?? units.error} />
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Link href="/" className="rounded-lg bg-tint px-4 py-2.5 text-sm font-semibold text-navy">Back</Link>
          <Button type="submit" kind="danger" busy={act.isPending} disabled={!ok}><Siren size={16} aria-hidden /> Dispatch Unit & Notify Patient</Button>
        </div>
      </form>
    </Card>
  );
}

function Finish({ r }: { r: ServiceRequest }) {
  const [ask, setAsk] = useState<"COMPLETED" | "CANCELLED" | null>(null);
  const act = useAct(r, "status");
  return (
    <Card className="space-y-3">
      <h2 className="text-base">Close This Request</h2>
      <ErrorNote error={act.error} />
      {ask ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="flex-1">{ask === "COMPLETED" ? "Mark as completed?" : "Cancel this request?"} This cannot be undone.</span>
          <Button kind="secondary" onClick={() => setAsk(null)}>No</Button>
          <Button kind={ask === "CANCELLED" ? "danger" : "primary"} busy={act.isPending} onClick={() => act.mutate({ status: ask })}>Yes</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {r.status !== "PENDING" ? <Button onClick={() => setAsk("COMPLETED")}>Mark Completed</Button> : null}
          <Button kind="secondary" onClick={() => setAsk("CANCELLED")}>Cancel Request</Button>
        </div>
      )}
    </Card>
  );
}

export default function RequestPage() {
  const { id } = useParams<{ id: string }>();
  const { data: r, error } = useQuery({ queryKey: ["request", id], queryFn: () => get<ServiceRequest>(`/api/admin/requests/${id}`), refetchInterval: 8_000 });
  if (!r) return <div className="p-7">{error ? <ErrorNote error={error} /> : <p className="text-muted">Loading…</p>}</div>;
  const amb = r.kind === "AMBULANCE";
  const open = r.status !== "COMPLETED" && r.status !== "CANCELLED";
  const title = !open ? "Request Details" : amb ? (r.status === "PENDING" ? "Dispatch Ambulance Unit" : "Ambulance Dispatched") : r.kind === "DOCTOR" ? "Assign Doctor & Confirm Slot" : "Schedule Visit";
  return (
    <>
      <PageHeader title={title} sub={r.title} left={<Link href="/" aria-label="Back to overview" className="rounded-full border border-line p-2"><ArrowLeft size={16} /></Link>}><StatusPill r={r} /></PageHeader>
      <div className="grid items-start gap-5 p-4 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <p className="mb-3 text-sm font-semibold text-action">{r.code}</p>
          {r.discount ? (
            <div className="mb-3 rounded-xl bg-success-bg px-3 py-2.5 text-success">
              <p className="text-xs font-semibold">TAKE OFF THE BILL</p>
              <p className="font-semibold">{r.discount}</p>
              <p className="text-xs">Coupon {r.coupon_code}</p>
            </div>
          ) : null}
          <dl className="space-y-3">
            <Item label={amb ? "Patient & Caller" : "Patient"}>{r.patient_name}</Item>
            <Item label="Phone"><a className="text-action underline" href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}>{r.phone}</a></Item>
            <Item label="Emergency Type" danger>{r.emergency_type}</Item>
            <Item label="Reason for Consultation">{r.reason}</Item>
            <Item label="Reported Symptoms">{r.symptoms}</Item>
            <Item label={amb ? "Pickup Location" : "Address"}>{r.address}</Item>
            {r.latitude != null && r.longitude != null ? <Item label="GPS"><a className="text-action underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`}>Open in Google Maps</a></Item> : null}
            <Item label="Patient Asked For">{r.preferred_at ? formatIst(r.preferred_at) : r.visit_window}</Item>
            <Item label="Requested">{formatIst(r.created_at)}</Item>
            <Item label="Assigned To">{r.assignee}</Item>
            <Item label="Confirmed For">{r.scheduled_at ? formatIst(r.scheduled_at) : null}</Item>
            <Item label="Crew Instructions">{r.instructions}</Item>
          </dl>
        </Card>
        <div className="space-y-5">
          {open && amb && r.status === "PENDING" ? <Dispatch key={r.id} r={r} /> : null}
          {open && !amb ? <Assign key={r.id} r={r} /> : null}
          {open ? <Finish key={r.status} r={r} /> : <Card><p className="text-sm text-muted">This request is closed. Nothing more to do.</p></Card>}
        </div>
      </div>
    </>
  );
}
