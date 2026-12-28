"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";

import { Button, Card, Dialog, ErrorNote, Input, inputClass, Label, PageHeader, Pill } from "@/components/ui";
import { call, get, type Coupon, type CouponInput } from "@/lib/api";
import { formatIst, fromIst, istParts } from "@/lib/format";

const KINDS = [["DOCTOR", "Doctor appointments"], ["PACKAGE", "Health packages"], ["PHYSIO", "Home physiotherapy"], ["LAB", "Home lab pickup"]] as const;
const day = (iso?: string | null) => (iso ? istParts(new Date(iso)).date : "");

function Editor({ coupon, onClose }: { coupon: Coupon | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [type, setType] = useState<CouponInput["discount_type"]>(coupon?.discount_type ?? "PERCENT");
  const save = useMutation({
    mutationFn: (body: CouponInput) => call(coupon ? "PUT" : "POST", `/api/admin/coupons${coupon ? `/${coupon.id}` : ""}`, body),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["coupons"] }); onClose(); },
  });
  return (
    <Dialog title={coupon ? "Edit Coupon" : "New Coupon"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "").trim();
        const n = (k: string) => (s(k) ? Number(s(k)) : null);
        save.mutate({
          code: s("code"), description: s("description"), discount_type: type, value: Number(s("value")), max_discount: n("max_discount"),
          kinds: f.getAll("kinds") as CouponInput["kinds"],
          starts_at: s("starts") ? fromIst(s("starts"), "00:00") : null, ends_at: s("ends") ? fromIst(s("ends"), "23:59") : null,
          max_uses: n("max_uses"), per_user_limit: Number(s("per_user_limit")), active: f.get("active") === "on",
        });
      }}>
        <Input label="Code" name="code" defaultValue={coupon?.code} placeholder="HEALTH10" required minLength={3} maxLength={20} pattern="[A-Za-z0-9\-]+" title="Letters, numbers and dashes only" />
        <Input label="Note for staff and patients" name="description" defaultValue={coupon?.description} maxLength={200} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Label label="Discount"><select value={type} onChange={(e) => setType(e.target.value as typeof type)} className={inputClass}><option value="PERCENT">Percent (%)</option><option value="FLAT">Rupees (₹)</option></select></Label>
          <Input label={type === "PERCENT" ? "Percent off" : "Rupees off"} name="value" type="number" required min={1} max={type === "PERCENT" ? 100 : 100000} defaultValue={coupon?.value} />
          {type === "PERCENT" ? <Input label="At most (₹)" name="max_discount" type="number" min={1} max={100000} placeholder="No limit" defaultValue={coupon?.max_discount ?? ""} /> : null}
        </div>
        <fieldset className="text-sm">
          <legend className="mb-1.5 font-semibold">Can be used for</legend>
          <div className="grid gap-2 sm:grid-cols-2">{KINDS.map(([k, label]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" name="kinds" value={k} defaultChecked={coupon ? coupon.kinds.includes(k) : true} /> {label}</label>)}</div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First day" name="starts" type="date" defaultValue={day(coupon?.starts_at)} />
          <Input label="Last day" name="ends" type="date" defaultValue={day(coupon?.ends_at)} />
          <Input label="Total uses allowed" name="max_uses" type="number" min={1} max={1000000} placeholder="No limit" defaultValue={coupon?.max_uses ?? ""} />
          <Input label="Uses per patient" name="per_user_limit" type="number" required min={1} max={1000} defaultValue={coupon?.per_user_limit ?? 1} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={coupon?.active ?? true} /> Can be used</label>
        <ErrorNote error={save.error} />
        <div className="flex justify-end gap-2"><Button kind="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={save.isPending}>Save</Button></div>
      </form>
    </Dialog>
  );
}

function state(c: Coupon, now: number): [string, string] {
  if (!c.active) return ["OFF", "bg-line text-muted"];
  if (c.ends_at && +new Date(c.ends_at) < now) return ["EXPIRED", "bg-danger-bg text-danger"];
  if (c.max_uses != null && (c.used ?? 0) >= c.max_uses) return ["FULLY USED", "bg-line text-muted"];
  if (c.starts_at && +new Date(c.starts_at) > now) return ["NOT STARTED", "bg-warning-bg text-warning"];
  return ["ACTIVE", "bg-success-bg text-success"];
}

export default function Coupons() {
  const [edit, setEdit] = useState<Coupon | null | undefined>();
  const { data, error, dataUpdatedAt } = useQuery({ queryKey: ["coupons"], queryFn: () => get<Coupon[]>("/api/admin/coupons") });
  return (
    <>
      <PageHeader title="Coupons" sub="Patients enter the code while booking. Staff take the discount off the bill."><Button onClick={() => setEdit(null)}><Plus size={16} aria-hidden /> New Coupon</Button></PageHeader>
      <div className="space-y-6 p-4 sm:p-7">
        <ErrorNote error={error} />
        {data && !data.length ? <Card><p className="text-center text-sm text-muted">No coupons yet.</p></Card> : null}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.map((c) => {
            const [text, cls] = state(c, dataUpdatedAt);
            return (
              <Card key={c.id} className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2"><h2 className="break-all text-base">{c.code}</h2><Pill className={cls}>{text}</Pill></div>
                <p className="text-sm font-semibold">{c.discount}</p>
                {c.description ? <p className="text-sm">{c.description}</p> : null}
                <p className="text-xs text-muted">{KINDS.filter(([k]) => c.kinds.includes(k)).map(([, label]) => label).join(" · ")}</p>
                <p className="flex-1 text-xs text-muted">Used {c.used ?? 0}{c.max_uses != null ? ` of ${c.max_uses}` : ""} times{c.ends_at ? ` · Until ${formatIst(c.ends_at)}` : ""}</p>
                <Button kind="secondary" className="self-start" aria-label={`Edit ${c.code}`} onClick={() => setEdit(c)}>Edit</Button>
              </Card>
            );
          })}
        </div>
      </div>
      {edit !== undefined ? <Editor coupon={edit} onClose={() => setEdit(undefined)} /> : null}
    </>
  );
}
