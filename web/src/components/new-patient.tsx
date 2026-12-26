"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { call, get, type HealthPackage, type RequestInput, type ServiceRequest } from "@/lib/api";

import { Button, Dialog, ErrorNote, Input, inputClass, Label } from "./ui";

export function NewPatient({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [kind, setKind] = useState<RequestInput["kind"]>("DOCTOR");
  const packages = useQuery({ queryKey: ["packages"], queryFn: () => get<HealthPackage[]>("/api/admin/packages") });
  const save = useMutation({
    mutationFn: (body: Record<string, FormDataEntryValue>) => call<ServiceRequest>("POST", "/api/admin/requests", body),
    onSuccess: (r) => {
      void qc.invalidateQueries();
      router.push(`/requests/${r.id}`);
    },
  });
  return (
    <Dialog title="New Patient Entry" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); }}>
        <Label label="Service">
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as RequestInput["kind"])} className={inputClass}>
            <option value="DOCTOR">Doctor appointment</option>
            <option value="AMBULANCE">Ambulance</option>
            <option value="PACKAGE">Health package</option>
            <option value="PHYSIO">Home physiotherapy</option>
            <option value="LAB">Home lab pickup</option>
          </select>
        </Label>
        <Input label="Patient full name" name="patient_name" required minLength={2} maxLength={120} />
        <Input label="Phone number" name="phone" type="tel" required />
        {kind === "DOCTOR" ? <><Input label="Reason for consultation" name="reason" required maxLength={200} /><Input label="Symptoms" name="symptoms" /></> : null}
        {kind === "AMBULANCE" ? <Label label="Emergency type"><select name="emergency_type" className={inputClass}>{["General", "Accident", "Cardiac", "Pregnancy", "Burn", "Injury", "Other"].map((t) => <option key={t}>{t}</option>)}</select></Label> : null}
        {kind === "PACKAGE" ? <Label label="Package"><select name="package_id" required className={inputClass}>{packages.data?.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></Label> : null}
        {kind === "AMBULANCE" || kind === "PHYSIO" || kind === "LAB" ? <Input label="Address" name="address" required /> : null}
        <ErrorNote error={save.error} />
        <div className="flex justify-end gap-2">
          <Button kind="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={save.isPending}>Create Request</Button>
        </div>
      </form>
    </Dialog>
  );
}
