"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button, Card, ErrorNote, Input, inputClass, Label, PageHeader } from "@/components/ui";
import { type Banner, call, get } from "@/lib/api";

function Editor({ saved }: { saved: Banner }) {
  const qc = useQueryClient();
  const [b, setB] = useState(saved);
  const save = useMutation({
    mutationFn: () => call<Banner>("PUT", "/api/admin/banner", b),
    onSuccess: (now) => { qc.setQueryData(["banner"], now); setB(now); },
  });
  const change = (part: Partial<Banner>) => { save.reset(); setB({ ...b, ...part }); };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Input label="Title" value={b.title} onChange={(e) => change({ title: e.target.value })} required minLength={2} maxLength={80} />
          <Label label="Message"><textarea value={b.body} onChange={(e) => change({ body: e.target.value })} rows={4} maxLength={300} className={inputClass} /></Label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Label (left)" value={b.tag} onChange={(e) => change({ tag: e.target.value })} maxLength={40} />
            <Input label="Small text (right)" value={b.note} onChange={(e) => change({ note: e.target.value })} maxLength={40} />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={b.active} onChange={(e) => change({ active: e.target.checked })} /> Show in the app</label>
          <ErrorNote error={save.error} />
          <div className="flex items-center gap-3">
            <Button type="submit" busy={save.isPending}>Save</Button>
            {save.isSuccess ? <p role="status" className="text-sm text-success">Saved. Patients see it within a minute.</p> : null}
          </div>
        </form>
      </Card>
      <section aria-label="Preview" className="max-w-sm space-y-2">
        <p className="text-sm font-semibold">Preview</p>
        {b.active ? (
          <div className="space-y-2.5 break-words rounded-2xl bg-navy p-[18px] text-white">
            {b.tag || b.note ? (
              <div className="flex items-center justify-between gap-2.5">
                {b.tag ? <span className="rounded-full bg-action px-2.5 py-1 text-[10.5px] font-semibold">{b.tag}</span> : null}
                {b.note ? <span className="text-xs text-blue-300">{b.note}</span> : null}
              </div>
            ) : null}
            <p className="font-display text-lg font-bold">{b.title}</p>
            {b.body ? <p className="text-sm text-slate-300">{b.body}</p> : null}
          </div>
        ) : <p className="text-sm text-muted">The banner is hidden in the app.</p>}
      </section>
    </div>
  );
}

export default function HomeBanner() {
  // No refetch while typing, so nothing replaces what the admin is writing.
  const { data, error } = useQuery({ queryKey: ["banner"], queryFn: () => get<Banner>("/api/banner"), refetchOnWindowFocus: false });
  return (
    <>
      <PageHeader title="Home Banner" sub="The card at the top of the app's home page" />
      <div className="space-y-6 p-4 sm:p-7">
        <ErrorNote error={error} />
        {data ? <Editor saved={data} /> : error ? null : <p className="text-sm text-muted">Loading…</p>}
      </div>
    </>
  );
}
