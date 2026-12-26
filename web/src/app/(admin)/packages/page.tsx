"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";

import { RequestsTable } from "@/components/requests-table";
import { Button, Card, Dialog, ErrorNote, Input, inputClass, Label, PageHeader, Pill } from "@/components/ui";
import { call, get, type HealthPackage, type PackageInput } from "@/lib/api";

function Editor({ pack, onClose }: { pack: HealthPackage | null; onClose: () => void }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (body: PackageInput) => call(pack ? "PUT" : "POST", `/api/admin/packages${pack ? `/${pack.id}` : ""}`, body),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["packages"] }); onClose(); },
  });
  return (
    <Dialog title={pack ? "Edit Package" : "New Package"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "");
        save.mutate({ title: s("title"), subtitle: s("subtitle"), description: s("description"), badge: s("badge"), tone: s("tone") as "blue" | "green", active: f.get("active") === "on" });
      }}>
        <Input label="Title" name="title" defaultValue={pack?.title} required minLength={2} maxLength={160} />
        <Input label="Short line" name="subtitle" defaultValue={pack?.subtitle} maxLength={200} />
        <Label label="Description"><textarea name="description" defaultValue={pack?.description} rows={3} maxLength={2000} className={inputClass} /></Label>
        <Input label="Badge" name="badge" defaultValue={pack?.badge} placeholder="72 TESTS INCLUDED" maxLength={40} />
        <Label label="Card colour"><select name="tone" defaultValue={pack?.tone ?? "blue"} className={inputClass}><option value="blue">Blue</option><option value="green">Green</option></select></Label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={pack?.active ?? true} /> Show in the app</label>
        <ErrorNote error={save.error} />
        <div className="flex justify-end gap-2"><Button kind="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={save.isPending}>Save</Button></div>
      </form>
    </Dialog>
  );
}

export default function Packages() {
  const [edit, setEdit] = useState<HealthPackage | null | undefined>();
  const { data, error } = useQuery({ queryKey: ["packages"], queryFn: () => get<HealthPackage[]>("/api/admin/packages") });
  return (
    <>
      <PageHeader title="Health Packages" sub="Packages patients see in the app"><Button onClick={() => setEdit(null)}><Plus size={16} aria-hidden /> New Package</Button></PageHeader>
      <div className="space-y-6 p-4 sm:p-7">
        <ErrorNote error={error} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.map((p) => (
            <Card key={p.id} className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2"><h2 className="text-base">{p.title}</h2><Pill className={p.active ? "bg-success-bg text-success" : "bg-line text-muted"}>{p.active ? "VISIBLE" : "HIDDEN"}</Pill></div>
              <p className="text-xs text-muted">{p.subtitle}</p>
              <p className="flex-1 text-sm">{p.description}</p>
              <Button kind="secondary" className="self-start" onClick={() => setEdit(p)}>Edit</Button>
            </Card>
          ))}
        </div>
        <RequestsTable title="Checkup Requests" kinds={["PACKAGE"]} />
      </div>
      {edit !== undefined ? <Editor pack={edit} onClose={() => setEdit(undefined)} /> : null}
    </>
  );
}
