import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, refreshSession, setSignedOutHandler, type User } from '@/api/client';

import { outbox } from './outbox';
import { endFirebaseSession } from './phone-login';
import { registerPush, unregisterPush } from './push';
import { readJson, tokenStore, writeJson } from './storage';

const USER = 'll_user';
type Auth = {
  ready: boolean;
  user: User | null;
  setUser: (u: User) => void;
  /** The first booking fills an empty profile. The server does the same when the booking arrives. */
  fillProfile: (name: string, phone: string) => void;
  signIn: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
};
const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [user, setState] = useState<User | null>(null);

  const setUser = useCallback((u: User | null) => {
    writeJson(USER, u);
    setState(u);
  }, []);
  const wipe = useCallback(() => {
    outbox.clear();
    qc.clear();
    setUser(null);
  }, [qc, setUser]);

  useEffect(() => {
    setSignedOutHandler(() => {
      void api.forget();
      wipe();
    });
    (async () => {
      const cached = readJson<User>(USER);
      if (cached && (await tokenStore.get())) {
        // Open straight away, even offline. Only a refusal from the server signs the person out.
        setState(cached);
        refreshSession()
          .then((u) => {
            setUser(u);
            void registerPush();
          })
          .catch((e) => {
            if (e?.status === 401) {
              void api.forget();
              wipe();
            }
          });
      }
    })()
      .catch(() => {})
      .finally(() => setReady(true));
  }, [setUser, wipe]);

  const value = useMemo<Auth>(
    () => ({
      ready,
      user,
      setUser,
      fillProfile: (name, phone) => {
        if (user && (!user.name || !user.phone))
          setUser({ ...user, name: user.name || name, phone: user.phone || phone });
      },
      signIn: async (idToken) => {
        const u = await api.firebaseLogin(idToken);
        void endFirebaseSession().catch(() => {});
        qc.clear();
        setUser(u);
        void registerPush();
      },
      signOut: async () => {
        await unregisterPush();
        await api.logout();
        wipe();
      },
    }),
    [ready, user, setUser, qc, wipe],
  );
  return <Ctx value={value}>{children}</Ctx>;
}

export function useAuth(): Auth {
  const v = use(Ctx);
  if (!v) throw new Error('useAuth needs AuthProvider');
  return v;
}
