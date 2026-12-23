import * as SecureStore from "expo-secure-store";

// Android emulators can't reach "localhost" (that's the emulator itself) —
// use 10.0.2.2, or your machine's LAN IP on a physical device. Override via
// EXPO_PUBLIC_API_URL in a .env file for your setup.
export const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000";

const TOKEN_KEY = "merchant_auth_token";

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

// Notified after login / logout (the socket reconnects with the new token).
const tokenListeners = new Set<() => void>();

export function onTokenChange(listener: () => void): () => void {
  tokenListeners.add(listener);
  return () => tokenListeners.delete(listener);
}

export async function setToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  tokenListeners.forEach((listener) => listener());
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  tokenListeners.forEach((listener) => listener());
}

export class ApiError extends Error {
  status: number;
  code?: string;
  /** Full error body from the server (e.g. retryAfterSeconds). */
  data?: Record<string, any>;
  constructor(message: string, status: number, code?: string, data?: Record<string, any>) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

// Called when the server rejects the saved token (expired, or signed with a
// different secret). The root layout sets it to sign out and open Login.
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: () => void): () => void {
  sessionExpiredHandler = handler;
  return () => {
    if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
  };
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true } = options;

  const headers: Record<string, string> = { "Content-Type": "application/json" };

  let sentToken: string | null = null;
  if (auth) {
    sentToken = await getToken();
    if (sentToken) headers.Authorization = `Bearer ${sentToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError("Network error — check your connection and API URL", 0);
  }

  const json = await response.json().catch(() => ({}));

  // The API answers 401 only when it rejects the token. Skip it if the user
  // has logged in again since this request went out (the token changed).
  if (response.status === 401 && sentToken && (await getToken()) === sentToken) {
    sessionExpiredHandler?.();
  }

  if (!response.ok || json.success === false) {
    throw new ApiError(json.message || "Something went wrong", response.status, json.code, json);
  }

  return json as T;
}
