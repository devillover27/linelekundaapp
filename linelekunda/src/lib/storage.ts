import 'expo-sqlite/localStorage/install';

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH = 'll_refresh_token';

/** The login token lives in the phone's encrypted keystore. The browser version is for previews only. */
export const tokenStore = {
  get: () => (Platform.OS === 'web' ? Promise.resolve(localStorage.getItem(REFRESH)) : SecureStore.getItemAsync(REFRESH)),
  set: async (v: string) =>
    Platform.OS === 'web' ? localStorage.setItem(REFRESH, v) : SecureStore.setItemAsync(REFRESH, v),
  clear: async () => (Platform.OS === 'web' ? localStorage.removeItem(REFRESH) : SecureStore.deleteItemAsync(REFRESH)),
};

export function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown) {
  if (value == null) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(value));
}
