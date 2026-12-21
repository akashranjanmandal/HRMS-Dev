import { API_BASE_URL } from "./api";

export type FieldKind = "login" | "logout" | "check_in" | "check_out" | "report";

export interface FieldRecord {
  client_id: string;
  user_id: number;
  kind: FieldKind;
  captured_at: string;
  lat?: number;
  lng?: number;
  accuracy_m?: number;
  title?: string;
  notes?: string;
  photo_base64?: string;
  state: "waiting" | "sent" | "refused";
  message?: string;
}

/** Who this phone belongs to. Kept on the phone so the app opens with no network. */
export interface Profile {
  id: number;
  email: string;
  salt: string;
  pinHash: string;
  wrongPins: number;
  signedIn: boolean;
}

const PROFILE_KEY = "xetalabs_field_profile";
// Separate from the web app's token: someone else signing in there must not end up sending this person's records.
const TOKEN_KEY = "xetalabs_field_token";
export const MAX_WRONG_PINS = 5;

export const loadProfile = (): Profile | null => JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null");
export const saveProfile = (p: Profile) => localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
export function forgetProfile() {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TODAY_KEY);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: text.encode(salt), iterations: 300_000 }, key, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------ records on the phone
function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("xetalabs-field", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("records", { keyPath: "client_id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("records", mode);
      const req = work(tx.objectStore("records"));
      // Resolve on the transaction, not the request: only then is the record safely on disk.
      tx.oncomplete = () => {
        open.result.close();
        resolve(req.result);
      };
      tx.onerror = tx.onabort = () => {
        open.result.close();
        reject(tx.error);
      };
    };
  });
}

export const putRecord = (r: FieldRecord) => run("readwrite", (s) => s.put(r));
const deleteRecord = (id: string) => run("readwrite", (s) => s.delete(id));
export const clearRecords = () => run("readwrite", (s) => s.clear());
export async function allRecords(): Promise<FieldRecord[]> {
  const rows: FieldRecord[] = await run("readonly", (s) => s.getAll());
  return rows.sort((a, b) => a.captured_at.localeCompare(b.captured_at));
}

// ------------------------------------------------------------------- server
export class HttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  if (res.ok) return res.json();
  const detail = await res.json().then((b) => b.detail, () => null);
  throw new HttpError(Array.isArray(detail) ? detail.map((d) => d.msg).join(". ") : (detail ?? `Server error (${res.status})`), res.status);
}

/** Returns null when a one-time code is needed next. */
export async function signIn(email: string, password: string, code?: string): Promise<{ id: number; email: string } | null> {
  const res = code
    ? await call<{ access_token: string }>("/api/auth/verify-otp", { email, code })
    : await call<{ mfa_required: boolean; access_token: string }>("/api/auth/login", { email, password });
  if (!res.access_token) return null;
  localStorage.setItem(TOKEN_KEY, res.access_token);
  const me = await call<{ id: number; email: string; permissions: string[] }>("/api/auth/me");
  if (!me.permissions.includes("attendance:create")) {
    localStorage.removeItem(TOKEN_KEY);
    throw new HttpError("This account can't record attendance. Ask HR to change its role.", 403);
  }
  return me;
}

let sending: Promise<"done" | "offline" | "sign-in"> | null = null;

/** Sends waiting records oldest first. Safe to call at any time; overlapping calls share one run. */
export function sync(userId: number) {
  sending ??= send(userId).finally(() => (sending = null));
  return sending;
}

async function send(userId: number): Promise<"done" | "offline" | "sign-in"> {
  const records = await allRecords();
  for (const r of records.filter((x) => x.state === "waiting" && x.user_id === userId)) {
    const { state: _state, message: _message, user_id: _user, ...event } = r;
    try {
      const saved = await call<{ system_note: string }>("/api/field/events", { ...event, sent_at: new Date().toISOString() });
      await putRecord({ ...r, photo_base64: undefined, state: "sent", message: saved.system_note });
    } catch (e) {
      if (!(e instanceof HttpError)) return "offline";
      if (e.status === 401) return "sign-in";
      if (e.status >= 500 || e.status === 429) return "offline";
      await putRecord({ ...r, state: "refused", message: e.message }); // kept with its photo; the rest still go
    }
  }
  const sent = (await allRecords()).filter((r) => r.state === "sent");
  for (const old of sent.slice(0, -50)) await deleteRecord(old.client_id);
  return "done";
}

// ------------------------------------------------------------------- phone
export function locate(timeout: number): Promise<Pick<FieldRecord, "lat" | "lng" | "accuracy_m">> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy_m: coords.accuracy }),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? "Location is blocked. Allow it for this app in your phone settings." : "Could not get your location. Move into the open and try again.")),
      { enableHighAccuracy: true, timeout, maximumAge: 15_000 }
    )
  );
}

export interface Today { userId: number; date: string; in: string | null; out: string | null }
const TODAY_KEY = "xetalabs_field_today";
export const localDay = (at = new Date()) => at.toLocaleDateString("en-CA");
/** What the server last said about today, so a check-in made on another device counts here too. */
export function savedToday(userId: number): Today | null {
  const t: Today | null = JSON.parse(localStorage.getItem(TODAY_KEY) ?? "null");
  return t?.userId === userId && t.date === localDay() ? t : null;
}
export async function fetchToday(userId: number): Promise<Today | null> {
  const r = await call<{ check_in_at: string | null; check_out_at: string | null } | null>("/api/attendance/today");
  const t = { userId, date: localDay(), in: r?.check_in_at ?? null, out: r?.check_out_at ?? null };
  localStorage.setItem(TODAY_KEY, JSON.stringify(t));
  return t;
}
