"use client";
import { useQuery } from "@tanstack/react-query";

import { ErrorNote, PageHeader, Pill } from "@/components/ui";
import { get, type Referral } from "@/lib/api";
import { formatIst } from "@/lib/format";

const Person = ({ name, phone }: { name: string; phone: string }) => (
  <td className="px-4 py-3"><b className="font-semibold">{name || "No name yet"}</b><br /><span className="text-xs text-muted">{phone}</span></td>
);

export default function Referrals() {
  const { data, error } = useQuery({ queryKey: ["referrals"], queryFn: () => get<Referral[]>("/api/admin/referrals") });
  return (
    <>
      <PageHeader title="Referrals" sub="The latest 100 patients who joined with a friend's code" />
      <div className="space-y-4 p-4 sm:p-7">
        <ErrorNote error={error} />
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-field text-xs"><tr>{["New Patient", "Invited By", "Joined", "Inviter's Bonus"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {data?.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <Person name={r.friend_name} phone={r.friend_phone} />
                  <Person name={r.referrer_name} phone={r.referrer_phone} />
                  <td className="px-4 py-3">{formatIst(r.joined_at)}</td>
                  <td className="px-4 py-3">{r.rewarded_at ? <><Pill className="bg-success-bg text-success">GIVEN</Pill><br /><span className="text-xs text-muted">{formatIst(r.rewarded_at)}</span></> : <Pill className="bg-warning-bg text-warning">AFTER FIRST VISIT</Pill>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data?.length ? null : <p className="p-8 text-center text-sm text-muted">{data ? "No referrals yet." : "Loading…"}</p>}
        </div>
      </div>
    </>
  );
}
