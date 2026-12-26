"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, Card, ErrorNote, Input } from "@/components/ui";
import { logout, requestOtp, verifyOtp } from "@/lib/api";

export default function Login() {
  const router = useRouter();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const ask = useMutation({ mutationFn: () => requestOtp(email.trim()), onSuccess: () => { setCode(""); setSent(true); } });
  const verify = useMutation({
    mutationFn: async () => {
      const user = await verifyOtp(email.trim(), code);
      if (user.role !== "ADMIN") {
        await logout();
        throw new Error("This email does not have admin access.");
      }
      return user;
    },
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(["me"], user);
      router.replace("/");
    },
  });
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm !p-7">
        <Image src="/logo.png" alt="" width={72} height={72} className="mx-auto" priority />
        <h1 className="mt-3 text-center text-2xl">Linelekunda Admin</h1>
        <p className="mb-5 mt-1 text-center text-sm text-muted">{sent ? `Enter the 6-digit code sent to ${email}` : "Sign in with your work email"}</p>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (sent) verify.mutate(); else ask.mutate(); }}>
          {sent ? (
            <Input label="6-digit code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus required />
          ) : (
            <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          )}
          <ErrorNote error={verify.error ?? ask.error} />
          <Button type="submit" className="w-full" busy={ask.isPending || verify.isPending} disabled={sent && code.length !== 6}>{sent ? "Sign In" : "Send Code"}</Button>
          {sent ? <Button kind="secondary" className="w-full" onClick={() => { setSent(false); verify.reset(); }}>Use a different email or resend</Button> : null}
        </form>
      </Card>
    </main>
  );
}
