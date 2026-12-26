"use client";
import clsx from "clsx";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

import type { ServiceRequest } from "@/lib/api";
import { statusInfo } from "@/lib/format";

const kinds = {
  primary: "bg-action text-white hover:bg-primary",
  danger: "bg-danger text-white hover:brightness-90",
  secondary: "bg-tint text-navy hover:brightness-95",
};
export const buttonClass = (kind: keyof typeof kinds = "primary") =>
  clsx("inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50", kinds[kind]);

export function Button({ kind, busy, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof kinds; busy?: boolean }) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} className={clsx(buttonClass(kind), className)}>
      {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export const inputClass = "w-full rounded-lg border border-line bg-field px-3 py-2.5 text-sm outline-none focus:border-action";
export const Label = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block space-y-1.5 text-sm">
    <span className="block font-semibold">{label}</span>
    {children}
  </label>
);
export const Input = ({ label, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
  <Label label={label}><input {...p} className={inputClass} /></Label>
);
export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <section className={clsx("rounded-2xl border border-line bg-white p-5 shadow-[0_1px_3px_rgba(15,37,55,.05)]", className)}>{children}</section>
);
export const Pill = ({ className, children }: { className?: string; children: ReactNode }) => (
  <span className={clsx("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold", className)}>{children}</span>
);
export function StatusPill({ r }: { r: Pick<ServiceRequest, "kind" | "status"> }) {
  if (r.kind === "AMBULANCE" && r.status === "PENDING") return <Pill className="bg-danger-bg text-danger">URGENT</Pill>;
  const s = statusInfo[r.status];
  return <Pill className={s.cls}>{s.label}</Pill>;
}
export const ErrorNote = ({ error }: { error: Error | null }) =>
  error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2.5 text-sm text-danger">{error.message}</p> : null;

export const PageHeader = ({ title, sub, left, children }: { title: string; sub: string; left?: ReactNode; children?: ReactNode }) => (
  <header className="flex min-h-[76px] flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-3 sm:px-7">
    {left}
    <div className="min-w-0 flex-1">
      <h1 className="text-xl">{title}</h1>
      <p className="text-xs text-muted">{sub}</p>
    </div>
    {children}
  </header>
);

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto w-full max-w-lg rounded-2xl p-6 backdrop:bg-navy/50">
      <h2 className="mb-4 text-lg">{title}</h2>
      {children}
    </dialog>
  );
}
