"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Ambulance, Gift, LayoutGrid, LogOut, Megaphone, Package, Stethoscope, TicketPercent, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { Button } from "@/components/ui";
import { ApiError, get, logout, refresh, type ServiceRequest } from "@/lib/api";

const nav = [
  ["/", "Operations Overview", LayoutGrid],
  ["/appointments", "Doctor Appointments", Stethoscope],
  ["/ambulance", "Ambulance Dispatch", Ambulance],
  ["/packages", "Health Packages", Package],
  ["/banner", "Home Banner", Megaphone],
  ["/coupons", "Coupons", TicketPercent],
  ["/referrals", "Referrals", Gift],
  ["/patients", "Patient Directory", Users],
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const qc = useQueryClient();
  const { data: user, error, refetch } = useQuery({ queryKey: ["me"], queryFn: refresh, staleTime: Infinity, retry: false });
  const denied = (error instanceof ApiError && error.status === 401) || (user && user.role !== "ADMIN");
  useEffect(() => {
    if (denied) router.replace("/login");
  }, [denied, router]);

  // On a request page, light up the section that request belongs to. The page itself loads the request.
  const id = path.startsWith("/requests/") ? path.split("/")[2] : null;
  const { data: open } = useQuery<ServiceRequest>({ queryKey: ["request", id], queryFn: () => get(`/api/admin/requests/${id}`), enabled: !!id && !!user && !denied });

  if (error && !denied) return <main className="p-10 text-center"><p className="mb-4">{error.message}</p><Button onClick={() => refetch()}>Try again</Button></main>;
  if (!user || denied) return <p className="p-10 text-center text-muted">Loading…</p>;

  const active = !id ? path : open?.kind === "AMBULANCE" ? "/ambulance" : open?.kind === "DOCTOR" ? "/appointments" : "/";
  return (
    <div className="min-h-screen lg:flex">
      <aside className="flex flex-col bg-navy p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0">
        <div className="flex items-center gap-3 px-1 lg:mb-6">
          <span className="rounded-xl bg-white p-1"><Image src="/logo.png" alt="" width={32} height={32} /></span>
          <div><p className="font-display font-bold leading-tight">Linelekunda</p><p className="text-xs text-slate-300">Admin Control Portal</p></div>
        </div>
        <nav aria-label="Main" className="mt-3 flex gap-1 overflow-x-auto lg:mt-0 lg:flex-col">
          {nav.map(([href, label, Icon]) => (
            <Link key={href} href={href} aria-current={active === href ? "page" : undefined}
              className={clsx("flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium", active === href ? "bg-action" : "text-slate-200 hover:bg-white/10")}>
              <Icon size={17} aria-hidden /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-3 flex items-center gap-3 border-t border-white/10 pt-3 lg:mt-auto">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-action text-sm font-bold">{(user.name || user.email || "A")[0].toUpperCase()}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.name || "Admin"}</p><p className="truncate text-xs text-slate-300">{user.email}</p></div>
          <button aria-label="Sign out" className="rounded-lg p-2 hover:bg-white/10" onClick={async () => { await logout().catch(() => {}); qc.clear(); router.replace("/login"); }}><LogOut size={17} /></button>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
