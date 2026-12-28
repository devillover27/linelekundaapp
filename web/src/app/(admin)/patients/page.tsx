"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { ErrorNote, inputClass, PageHeader } from "@/components/ui";
import { get, type User } from "@/lib/api";

export default function Patients() {
  const [q, setQ] = useState("");
  const term = useDeferredValue(q);
  const { data, error } = useQuery({ queryKey: ["patients", term], queryFn: () => get<User[]>(`/api/admin/patients?${new URLSearchParams({ q: term })}`), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title="Patient Directory" sub="Patients who have signed in to the app"><input aria-label="Search patients" placeholder="Search name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} !w-72`} /></PageHeader>
      <div className="space-y-4 p-4 sm:p-7">
        <ErrorNote error={error} />
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-field text-xs"><tr>{["Patient", "Phone", "Blood Group", "Age / Gender", "Address", "Emergency Contact"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {data?.map((u) => (
                <tr key={u.id} className="border-t border-line align-top">
                  <td className="px-4 py-3"><b className="font-semibold">{u.name || "No name yet"}</b><br /><span className="text-xs text-muted">{u.email ?? ""}</span></td>
                  {[u.phone, u.blood_group, [u.age != null ? `${u.age} yrs` : "", u.gender].filter(Boolean).join(" · "), u.address, [u.emergency_name, u.emergency_phone].filter(Boolean).join(" · ")].map((v, i) => <td key={i} className="max-w-64 px-4 py-3">{v || "–"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          {data?.length ? null : <p className="p-8 text-center text-sm text-muted">{data ? "No patients found." : "Loading…"}</p>}
        </div>
      </div>
    </>
  );
}
