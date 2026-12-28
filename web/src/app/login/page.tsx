"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, Card, ErrorNote, Input } from "@/components/ui";
import { firebaseLogin } from "@/lib/api";
import { passwordLogin, resetPassword } from "@/lib/firebase";

export default function Login() {
  const router = useRouter();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const reset = useMutation({ mutationFn: () => resetPassword(email.trim()) });
  const login = useMutation({
    mutationFn: async () => firebaseLogin(await passwordLogin(email.trim(), password)),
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
        <p className="mb-5 mt-1 text-center text-sm text-muted">Sign in with your work email</p>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); reset.reset(); login.mutate(); }}>
          <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          <ErrorNote error={login.error ?? reset.error} />
          {reset.isSuccess ? <p role="status" className="text-sm text-muted">If this email has an account, a reset link is on its way.</p> : null}
          <Button type="submit" className="w-full" busy={login.isPending}>Sign In</Button>
          <Button kind="secondary" className="w-full" busy={reset.isPending} disabled={!email.trim()} onClick={() => { login.reset(); reset.mutate(); }}>Forgot password</Button>
        </form>
      </Card>
    </main>
  );
}
