/**
 * Keeps the last answer of every database request on this device, so the app can show the figures
 * without a connection. The network always wins; the copy is only read when it fails, and it is
 * removed on sign out.
 */
import type { TursoTokenResponse } from "@/services/tursoService";

const DATA_CACHE = "cashpy-data-v1";
const TOKEN_KEY = "offlineToken";

const hasCacheStorage = () => typeof caches !== "undefined" && !!globalThis.crypto?.subtle;

const cacheKey = async (request: Request) => {
  const body = await request.clone().text();
  const bytes = new TextEncoder().encode(`${request.method} ${request.url} ${body}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"));
  return `https://offline.invalid/${hex.join("")}`;
};

// What the last requests found out. `navigator.onLine` is not enough: it stays true on a network
// with no way out, so the app goes by requests that actually fail.
const flag = () => {
  let value = false;
  const listeners = new Set<() => void>();
  return {
    subscribe: (notify: () => void) => {
      listeners.add(notify);
      return () => void listeners.delete(notify);
    },
    get: () => value,
    set: (next: boolean) => {
      if (value === next) return;
      value = next;
      listeners.forEach((notify) => notify());
    },
  };
};

/** The database could not be reached. */
export const unreachable = flag();
/** Something asked for has no saved copy, so the page says so instead of showing zeros. */
export const missingData = flag();

export const offlineFetch = async (request: Request): Promise<Response> => {
  if (!hasCacheStorage()) return fetch(request);
  const key = await cacheKey(request);
  try {
    const response = await fetch(request);
    unreachable.set(false);
    if (response.ok) {
      const cache = await caches.open(DATA_CACHE);
      await cache.put(key, response.clone());
    }
    return response;
  } catch (error) {
    unreachable.set(true);
    const saved = await caches.match(key, { cacheName: DATA_CACHE });
    if (saved) return saved;
    missingData.set(true);
    throw error;
  }
};

/** True when a request failed for lack of network rather than being refused. */
export const isNetworkFailure = (error: unknown) => !navigator.onLine || error instanceof TypeError;

export const saveOfflineToken = (user: string, token: TursoTokenResponse) =>
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ user, token }));

export const loadOfflineToken = (user: string): TursoTokenResponse | undefined => {
  try {
    const saved = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? "null");
    return saved?.user === user ? (saved.token as TursoTokenResponse) : undefined;
  } catch {
    return undefined;
  }
};

export const clearOfflineData = () => {
  localStorage.removeItem(TOKEN_KEY);
  if (hasCacheStorage()) void caches.delete(DATA_CACHE);
};
