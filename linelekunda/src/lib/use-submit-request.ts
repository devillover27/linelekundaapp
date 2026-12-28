import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRef } from 'react';

import { api, NetworkError, type RequestInput } from '@/api/client';

import { useAuth } from './auth';
import { outbox } from './outbox';

type Input = Omit<RequestInput, 'client_id'>;

/** Sends a request. Trying again with the same details reuses the same id, so it can never book twice. */
export function useSubmitRequest(title: string) {
  const qc = useQueryClient();
  const { fillProfile } = useAuth();
  const last = useRef<{ key: string; id: string } | null>(null);
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: Input) => {
      const key = JSON.stringify(input);
      if (last.current?.key !== key) last.current = { key, id: randomUUID() };
      const body = { ...input, client_id: last.current.id } as RequestInput & { client_id: string };
      try {
        return { waiting: false as const, request: await api.createRequest(body) };
      } catch (e) {
        if (!(e instanceof NetworkError) || input.kind === 'AMBULANCE') throw e;
        outbox.add({ body, title, savedAt: new Date().toISOString() });
        return { waiting: true as const, request: null };
      }
    },
    onSuccess: (_, input) => {
      fillProfile(input.patient_name, input.phone);
      last.current = null;
      for (const key of ['requests', 'coupons', 'notifications']) void qc.invalidateQueries({ queryKey: [key] });
    },
  });
}
