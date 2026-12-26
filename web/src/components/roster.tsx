"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { call, get } from "@/lib/api";

import { Button, Dialog, ErrorNote, Input, Pill } from "./ui";

type FieldDef = { key: string; label: string; required?: boolean; number?: boolean };
type Row = { id: string; name: string; active: boolean } & Record<string, unknown>;
const lists = {
  doctors: {
    button: "Manage Doctors", one: "Doctor",
    fields: [{ key: "name", label: "Name", required: true }, { key: "specialty", label: "Specialty", required: true }, { key: "room", label: "Room" }] as FieldDef[],
  },
  ambulances: {
    button: "Manage Units", one: "Ambulance Unit",
    fields: [{ key: "name", label: "Unit name", required: true }, { key: "driver", label: "Driver" }, { key: "paramedic", label: "Paramedic" }, { key: "eta_minutes", label: "Usual arrival time (minutes)", required: true, number: true }] as FieldDef[],
  },
};

/** Add, edit or hide the doctors or ambulance units that admins can assign. */
export function Roster({ kind }: { kind: keyof typeof lists }) {
  const def = lists[kind];
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const { data, error } = useQuery({ queryKey: [kind, "all"], queryFn: () => get<Row[]>(`/api/admin/${kind}`), enabled: open });
  const row = edit && edit !== "new" ? edit : null;
  const save = useMutation({
    mutationFn: (body: object) => call(row ? "PUT" : "POST", `/api/admin/${kind}${row ? `/${row.id}` : ""}`, body),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: [kind] }); setEdit(null); },
  });
  const start = (r: Row | "new") => { save.reset(); setEdit(r); };
  return (
    <>
      <Button kind="secondary" onClick={() => { setEdit(null); setOpen(true); }}>{def.button}</Button>
      {open ? (
        <Dialog title={edit ? `${row ? "Edit" : "New"} ${def.one}` : def.button} onClose={() => setOpen(false)}>
          {edit ? (
            <form key={row?.id ?? "new"} className="space-y-4" onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              save.mutate({ active: f.get("active") === "on", ...Object.fromEntries(def.fields.map((x) => [x.key, x.number ? Number(f.get(x.key)) : String(f.get(x.key)).trim()])) });
            }}>
              {def.fields.map((x) => <Input key={x.key} name={x.key} label={x.label} required={x.required} type={x.number ? "number" : "text"} min={x.number ? 1 : undefined} max={x.number ? 240 : undefined} maxLength={120} defaultValue={String(row?.[x.key] ?? (x.number ? 15 : ""))} />)}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={row?.active ?? true} /> Can be assigned</label>
              <ErrorNote error={save.error} />
              <div className="flex justify-end gap-2"><Button kind="secondary" onClick={() => setEdit(null)}>Back</Button><Button type="submit" busy={save.isPending}>Save</Button></div>
            </form>
          ) : (
            <div className="space-y-3">
              <ErrorNote error={error} />
              <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                {data?.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="flex-1 font-semibold">{r.name}</span>
                    {r.active ? null : <Pill className="bg-line text-muted">OFF</Pill>}
                    <Button kind="secondary" aria-label={`Edit ${r.name}`} className="!px-3 !py-1.5" onClick={() => start(r)}>Edit</Button>
                  </li>
                ))}
              </ul>
              <div className="flex justify-end gap-2"><Button kind="secondary" onClick={() => setOpen(false)}>Close</Button><Button onClick={() => start("new")}>Add {def.one}</Button></div>
            </div>
          )}
        </Dialog>
      ) : null}
    </>
  );
}
