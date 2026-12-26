import { useSyncExternalStore } from 'react';

import { api, ApiError, type RequestInput } from '@/api/client';

import { readJson, writeJson } from './storage';

/**
 * Bookings made without internet. They wait on the phone and are sent when the network returns.
 * Each has a client_id, so sending twice still makes one booking.
 * Ambulance requests are never put here: a waiting emergency must not look like a sent one.
 */
export type Waiting = { body: RequestInput & { client_id: string }; title: string; savedAt: string; error?: string };

const KEY = 'll_outbox';
let items: Waiting[] = readJson<Waiting[]>(KEY) ?? [];
let flushing: Promise<number> | null = null;
const listeners = new Set<() => void>();

function update(next: Waiting[]) {
  items = next;
  writeJson(KEY, next.length ? next : null);
  listeners.forEach((l) => l());
}

export const outbox = {
  add(item: Waiting) {
    if (item.body.kind === 'AMBULANCE') throw new Error('Ambulance requests cannot wait');
    update([...items.filter((i) => i.body.client_id !== item.body.client_id), item]);
  },
  remove: (id: string) => update(items.filter((i) => i.body.client_id !== id)),
  clear: () => update([]),
  /** Returns how many were sent. */
  flush(): Promise<number> {
    flushing ??= (async () => {
      let sent = 0;
      for (const item of items.filter((i) => !i.error)) {
        const id = item.body.client_id;
        // Cancelled or signed out while an earlier one was sending.
        if (!items.some((i) => i.body.client_id === id)) continue;
        try {
          await api.createRequest(item.body);
          outbox.remove(id);
          sent++;
        } catch (e) {
          if (!(e instanceof ApiError) || e.status === 401 || e.status >= 500) break; // try again later
          update(items.map((i) => (i.body.client_id === id ? { ...i, error: e.message } : i)));
        }
      }
      return sent;
    })().finally(() => {
      flushing = null;
    });
    return flushing;
  },
};

export const useOutbox = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => items,
    () => items,
  );
