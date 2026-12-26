"use client";
import { useQuery } from "@tanstack/react-query";
import { Ambulance, FlaskConical, Plus, ShieldPlus, Stethoscope } from "lucide-react";
import { useState } from "react";

import { NewPatient } from "@/components/new-patient";
import { RequestsTable } from "@/components/requests-table";
import { Button, Card, ErrorNote, PageHeader, Pill } from "@/components/ui";
import { get, type Stats } from "@/lib/api";

export default function Overview() {
  const [adding, setAdding] = useState(false);
  const { data: s, error } = useQuery({ queryKey: ["stats"], queryFn: () => get<Stats>("/api/admin/stats"), refetchInterval: 8_000 });
  const cards = [
    ["Active Ambulance", s?.active_ambulance, "Priority queue", Ambulance, "bg-danger-bg text-danger", "text-danger"],
    ["Doctor Requests", s?.doctor_requests, s ? `${s.doctor_unassigned} unassigned` : "", Stethoscope, "bg-sky text-primary", "text-warning"],
    ["Checkup Packages", s?.checkup_packages, "Open requests", ShieldPlus, "bg-green-100 text-green-700", "text-success"],
    ["Home Physio & Labs", s?.home_physio_labs, "Home visits", FlaskConical, "bg-warning-bg text-warning", "text-primary"],
  ] as const;
  return (
    <>
      <PageHeader title="Admin Operations Dashboard" sub="Central hub for patient requests and care assignment">
        {error ? <Pill className="bg-danger-bg text-danger">CONNECTION LOST</Pill> : <Pill className="bg-success-bg text-success">● LIVE</Pill>}
        <Button onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> New Patient Entry</Button>
      </PageHeader>
      <div className="space-y-6 p-4 sm:p-7">
        <ErrorNote error={error} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(([label, value, note, Icon, tile, noteCls]) => (
            <Card key={label}>
              <div className="flex items-center justify-between text-sm font-medium text-muted">{label}<span className={`rounded-xl p-2.5 ${tile}`}><Icon size={18} aria-hidden /></span></div>
              <div className="mt-2 flex items-end justify-between"><span className="font-display text-3xl font-bold">{value ?? "–"}</span><span className={`text-xs font-semibold ${noteCls}`}>{note}</span></div>
            </Card>
          ))}
        </div>
        <RequestsTable title="Live Patient Requests Queue" />
      </div>
      {adding ? <NewPatient onClose={() => setAdding(false)} /> : null}
    </>
  );
}
