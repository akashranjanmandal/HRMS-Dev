"use client";

/**
 * Fetch wrapper for the Xetalabs HRMS backend (FastAPI, see
 * backend/app/routers/*). The backend runs on port 8010 in dev — see
 * CLAUDE.md ("8010, not 8002 — AVFU uses 8002") — overridable via
 * NEXT_PUBLIC_API_BASE_URL (see .env.example at the project root).
 */
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:8010";

const TOKEN_KEY = "xetalabs_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

/** Each app has its own sign-in page. */
export const loginPage = () => (/^\/projects(\/|$)/.test(window.location.pathname) ? "/projects/login" : "/login");

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let running = 0;
/** Tells the progress bar how many requests are in flight. */
function active(change: number) {
  running += change;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("requests", { detail: running }));
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }), // the browser sets it for files
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const changes = !!options.method && !path.startsWith("/api/auth/");
  active(1);
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  } finally {
    active(-1);
  }

  // A 401 from the sign-in calls means a wrong password or code, not an ended session.
  if (res.status === 401 && !/^\/api\/auth\/(login|verify-otp)$/.test(path)) {
    clearToken();
    if (typeof window !== "undefined" && !/^\/(login|field|projects\/login)/.test(window.location.pathname)) {
      window.location.href = loginPage();
    }
    throw new ApiError("Session expired. Please sign in again.", 401);
  }

  if (!res.ok) {
    let detail = res.status >= 500 ? "The server had a problem. Please try again." : "That did not work. Please try again.";
    try {
      const body = await res.json();
      detail = Array.isArray(body.detail) ? body.detail.map((d: { msg: string }) => d.msg).join(". ") : body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(detail, res.status);
  }

  const body = res.status === 204 ? (null as T) : await res.json();
  if (changes) window.dispatchEvent(new Event("data-changed")); // lists on screen reload (lib/data.ts)
  return body;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  /** Sends files with form values. Empty values are left out. */
  upload: <T>(path: string, values: Record<string, unknown>, method = "POST") => {
    const body = new FormData();
    for (const [k, v] of Object.entries(values)) if (v !== null && v !== undefined && v !== "") body.append(k, v instanceof File ? v : String(v));
    return request<T>(path, { method, body });
  },
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

/**
 * Downloads a file from an export endpoint (Excel reports, bank files,
 * etc.) and saves it client-side using the filename the server suggests.
 */
export async function downloadFile(path: string): Promise<void> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { headers });
  if (res.status === 401) {
    clearToken();
    window.location.href = loginPage();
    return;
  }
  if (!res.ok) throw new ApiError((await res.json().catch(() => null))?.detail ?? "Could not download the file", res.status);

  const disposition = res.headers.get("content-disposition") ?? "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] ?? "download.xlsx";

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Address for showing a protected image on the page. Release it with URL.revokeObjectURL. */
export async function imageUrl(path: string): Promise<string> {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new ApiError("Could not load the photo", res.status);
  return URL.createObjectURL(await res.blob());
}

/** Opens a protected image in a new tab; a plain link can't carry the sign-in token. */
export async function openFile(path: string): Promise<void> {
  const tab = window.open("", "_blank"); // before the await, or the browser blocks it as a pop-up
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) {
    tab?.close();
    throw new ApiError("Could not open the file", res.status);
  }
  const url = URL.createObjectURL(await res.blob());
  if (tab) tab.location.href = url;
}

export { API_BASE_URL };
