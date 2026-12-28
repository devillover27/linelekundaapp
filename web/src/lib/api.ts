import type { components, paths } from "./schema";

type S = components["schemas"];
export type User = S["UserOut"];
export type ServiceRequest = S["RequestOut"];
export type RequestInput = S["RequestIn"];
export type RequestPage = S["RequestPage"];
export type Doctor = S["DoctorOut"];
export type Ambulance = S["AmbulanceOut"];
export type HealthPackage = S["PackageOut"];
export type PackageInput = S["PackageIn"];
export type Banner = S["BannerOut"];
export type Coupon = S["CouponOut"];
export type CouponInput = S["CouponIn"];
export type Referral = S["ReferralOut"];
export type Stats = S["Stats"];
export type Path = keyof paths;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// The short-lived token stays in memory. The long-lived one is an HttpOnly cookie that scripts cannot read.
let token: string | null = null;
let refreshing: Promise<User> | null = null;

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: {
        "X-Client": "web",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your internet connection.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const d = data?.detail;
    const message = Array.isArray(d) ? String(d[0]?.msg ?? "").replace(/^Value error, /, "") : d;
    throw new ApiError(res.status, message || "Something went wrong. Please try again.");
  }
  return data as T;
}

const keep = (t: S["Tokens"]) => {
  token = t.access_token;
  return t.user;
};

export function refresh(): Promise<User> {
  // Tabs share one single-use cookie, so only one tab may refresh at a time.
  const run = () => send<S["Tokens"]>("POST", "/api/auth/refresh", {}).then(keep);
  refreshing ??= (navigator.locks ? navigator.locks.request("ll-refresh", run) : run()).finally(() => {
    refreshing = null;
  }) as Promise<User>;
  return refreshing;
}

export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!token) await refresh();
  try {
    return await send<T>(method, path, body);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    await refresh();
    return send<T>(method, path, body);
  }
}
export const get = <T,>(path: string) => call<T>("GET", path);

export const firebaseLogin = (id_token: string) => send<S["Tokens"]>("POST", "/api/auth/firebase", { id_token }).then(keep);
export async function logout() {
  await send("POST", "/api/auth/logout", {});
  token = null;
}
