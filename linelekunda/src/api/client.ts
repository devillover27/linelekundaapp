import { API_URL } from '@/lib/config';
import { tokenStore } from '@/lib/storage';

import type { components } from './schema';

type S = components['schemas'];
export type User = S['UserOut'];
export type UserPatch = S['UserPatch'];
export type ServiceRequest = S['RequestOut'];
export type RequestInput = S['RequestIn'];
export type HealthPackage = S['PackageOut'];
export type Banner = S['BannerOut'];
export type CouponCheck = S['CouponCheck'];
export type MyCoupon = S['MyCoupon'];
export type MyReferral = S['MyReferral'];
export type AppNotification = S['NotificationOut'];

/** The server answered and said no. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
/** No answer: offline, timed out, or the server is down. The request may or may not have arrived. */
export class NetworkError extends Error {
  constructor() {
    super('No internet connection. Please check your network and try again.');
  }
}

let accessToken: string | null = null;
let refreshing: Promise<User> | null = null;
let onSignedOut: () => void = () => {};
export const setSignedOutHandler = (fn: () => void) => {
  onSignedOut = fn;
};

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15_000);
  let status: number;
  let text: string;
  try {
    const res = await fetch(API_URL + path, {
      method,
      signal: abort.signal,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    status = res.status;
    text = await res.text();
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
  if (status >= 502 && status <= 504) throw new NetworkError();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError(status, 'Something went wrong. Please try again.');
  }
  if (status >= 400) {
    const detail = data?.detail;
    const message = Array.isArray(detail)
      ? String(detail[0]?.msg ?? '').replace(/^Value error, /, '')
      : typeof detail === 'string'
        ? detail
        : '';
    throw new ApiError(status, message || 'Something went wrong. Please try again.');
  }
  return data as T;
}

async function keep(t: S['Tokens']): Promise<User> {
  accessToken = t.access_token;
  if (t.refresh_token) await tokenStore.set(t.refresh_token);
  return t.user;
}

/** Swap the saved login for a fresh one. Shared, because each refresh token works only once. */
export function refreshSession(): Promise<User> {
  refreshing ??= (async () => {
    const refresh_token = await tokenStore.get();
    if (!refresh_token) throw new ApiError(401, 'Please sign in again');
    return keep(await send<S['Tokens']>('POST', '/api/auth/refresh', { refresh_token }));
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    if (!accessToken) await refreshSession();
    try {
      return await send<T>(method, path, body);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
      await refreshSession();
      return await send<T>(method, path, body);
    }
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) onSignedOut();
    throw e;
  }
}

export const api = {
  firebaseLogin: async (id_token: string) => keep(await send<S['Tokens']>('POST', '/api/auth/firebase', { id_token })),
  logout: async () => {
    const refresh_token = await tokenStore.get();
    accessToken = null;
    await tokenStore.clear();
    if (refresh_token) await send('POST', '/api/auth/logout', { refresh_token }).catch(() => {});
  },
  forget: async () => {
    accessToken = null;
    await tokenStore.clear();
  },
  updateMe: (body: UserPatch) => call<User>('PATCH', '/api/me', body),
  banner: () => call<Banner>('GET', '/api/banner'),
  packages: () => call<HealthPackage[]>('GET', '/api/packages'),
  requests: () => call<ServiceRequest[]>('GET', '/api/requests'),
  createRequest: (body: RequestInput) => call<ServiceRequest>('POST', '/api/requests', body),
  cancelRequest: (id: string) => call<ServiceRequest>('POST', `/api/requests/${id}/cancel`),
  checkCoupon: (code: string, kind: RequestInput['kind']) => call<CouponCheck>('POST', '/api/coupons/check', { code, kind }),
  coupons: () => call<MyCoupon[]>('GET', '/api/me/coupons'),
  referral: () => call<MyReferral>('GET', '/api/me/referral'),
  enterReferral: (code: string) => call<CouponCheck>('POST', '/api/me/referral', { code }),
  notifications: () => call<AppNotification[]>('GET', '/api/me/notifications'),
  markRead: () => call<void>('POST', '/api/me/notifications/read'),
  savePushToken: (token: string) => call<void>('PUT', '/api/me/push-token', { token }),
  removePushToken: (token: string) => call<void>('DELETE', '/api/me/push-token', { token }),
};
