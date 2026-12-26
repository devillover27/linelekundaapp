"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { get, type RequestPage, type ServiceRequest } from "@/lib/api";
import { formatIst } from "@/lib/format";

import { Button, buttonClass, ErrorNote, inputClass, StatusPill } from "./ui";

function action(r: ServiceRequest): [string, "primary" | "danger" | "secondary"] {
  if (r.status === "PENDING") return r.kind === "AMBULANCE" ? ["Dispatch Unit", "danger"] : r.kind === "DOCTOR" ? ["Assign Doctor", "primary"] : ["Schedule Visit", "primary"];
  if (r.status === "CONFIRMED") return ["Manage Slot", "secondary"];
  return ["View", "secondary"];
}
const SIZE = 25;

export function RequestsTable({ title, kinds = [] }: { title: string; kinds?: ServiceRequest["kind"][] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(true);
  const [page, setPage] = useState(0);
  const params = new URLSearchParams({ q: useDeferredValue(q), open_only: String(open), limit: String(SIZE), offset: String(page * SIZE) });
  kinds.forEach((k) => params.append("kind", k));
  const { data, error, isPending } = useQuery({
    queryKey: ["requests", params.toString()],
    queryFn: () => get<RequestPage>(`/api/admin/requests?${params}`),
    refetchInterval: 8_000,
    placeholderData: keepPreviousData,
  });
  const total = data?.total ?? 0;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-base">{title}</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!open} onChange={(e) => { setOpen(!e.target.checked); setPage(0); }} /> Show finished
        </label>
        <input aria-label="Search patient or ID" placeholder="Search patient or ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className={`${inputClass} !w-60 !bg-white`} />
      </div>
      <ErrorNote error={error} />
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-field text-xs">
            <tr>{["Request ID", "Patient", "Service Details", "Requested Time", "Status", "Admin Operation"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold last:text-right">{h}</th>)}</tr>
          </thead>
          <tbody>
            {data?.items.map((r) => {
              const [label, kind] = action(r);
              return (
                <tr key={r.id} className="border-t border-line">
                  <td className="px-4 py-3 font-semibold text-action">{r.code}</td>
                  <td className="px-4 py-3"><b className="font-semibold">{r.patient_name}</b><br /><span className="text-xs text-muted">{r.phone}</span></td>
                  <td className="max-w-64 px-4 py-3">{r.title}{r.reason ? <span className="block text-xs text-muted">{r.reason}</span> : null}</td>
                  <td className="px-4 py-3 text-muted">{formatIst(r.created_at)}</td>
                  <td className="px-4 py-3"><StatusPill r={r} /></td>
                  <td className="px-4 py-3 text-right"><Link href={`/requests/${r.id}`} className={`${buttonClass(kind)} !px-3 !py-2 whitespace-nowrap`}>{label}</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {isPending || !total ? <p className="p-8 text-center text-sm text-muted">{isPending ? "Loading…" : "No requests here right now."}</p> : null}
      </div>
      {total > SIZE ? (
        <div className="flex items-center justify-end gap-3 text-sm">
          <span className="text-muted">{page * SIZE + 1}–{Math.min(total, (page + 1) * SIZE)} of {total}</span>
          <Button kind="secondary" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button kind="secondary" disabled={(page + 1) * SIZE >= total} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
    </section>
  );
}
