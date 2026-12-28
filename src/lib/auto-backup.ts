import { db, onLocalChange } from "./db";
import { driveEmail, driveStore, NeedsPermission } from "./drive";
import { askPermission, loadGoogle, type Permission } from "./google";
import { syncOnce } from "./sync";

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** False until a Google client id is set. The app then offers backup files only. */
export const hasDrive = Boolean(clientId);

export type BackupState = {
  /** The connected account. Null when not connected, undefined before we have looked. */
  email: string | null | undefined;
  /** "tap": Google wants one tap before it accepts more changes. */
  phase: "idle" | "busy" | "offline" | "failed" | "tap";
};

const START: BackupState = { email: undefined, phase: "idle" };
let state = START;
const listeners = new Set<() => void>();
export const backupState = () => state;
export const backupStateOnServer = () => START;
export function subscribeBackup(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
function set(change: Partial<BackupState>) {
  state = { ...state, ...change };
  listeners.forEach((fn) => fn());
}

const KEY = "sheti-vahi:drive";
type Saved = { email: string } & Partial<Permission>;
function readSaved(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}
const writeSaved = (saved: Saved) => localStorage.setItem(KEY, JSON.stringify(saved));

let running = false;
let again = false;
let failures = 0;
let retry: ReturnType<typeof setTimeout> | undefined;

/** Backs up now. Called after each change, on opening, and when the network returns. */
async function run() {
  const saved = readSaved();
  if (!hasDrive || !saved) return;
  if (running) {
    again = true;
    return;
  }
  clearTimeout(retry);
  if (!navigator.onLine) return set({ phase: "offline" });
  if (!saved.token || (saved.until ?? 0) <= Date.now()) return set({ phase: "tap" });

  running = true;
  set({ phase: "busy" });
  try {
    const store = driveStore(saved.token);
    do {
      again = false;
      // One tab at a time, so two open tabs do not make two files.
      await navigator.locks.request("sheti-vahi-backup", () => syncOnce(db, store));
    } while (again);
    failures = 0;
    set({ phase: "idle" });
  } catch (error) {
    if (error instanceof NeedsPermission) {
      writeSaved({ email: saved.email });
      set({ phase: "tap" });
    } else {
      console.warn("backup will be tried again", error);
      set({ phase: navigator.onLine ? "failed" : "offline" });
      retry = setTimeout(run, Math.min(5_000 * 2 ** failures++, 300_000));
    }
  } finally {
    running = false;
  }
}

export function startAutoBackup() {
  if (!hasDrive) return () => {};
  const wake = () => {
    void run();
  };
  const whenSeen = () => document.visibilityState === "visible" && wake();
  const stopListening = onLocalChange(() => void run());
  window.addEventListener("online", wake);
  window.addEventListener("offline", run);
  document.addEventListener("visibilitychange", whenSeen);
  set({ email: readSaved()?.email ?? null });
  wake();
  return () => {
    stopListening();
    clearTimeout(retry);
    window.removeEventListener("online", wake);
    window.removeEventListener("offline", run);
    document.removeEventListener("visibilitychange", whenSeen);
  };
}

export type ConnectResult = "ok" | "closed" | "refused" | "failed";

/** Call when the button appears: a slow download after the tap would make Chrome block Google's window. */
export function prepareConnect() {
  if (hasDrive && navigator.onLine) loadGoogle().catch(() => {});
}

/** First connection, and the one tap that renews it. Call straight from a tap. */
export async function connectDrive(): Promise<ConnectResult> {
  if (!clientId) return "failed";
  try {
    const given = await askPermission(clientId, readSaved()?.email);
    if (typeof given === "string") return given;
    const email = await driveEmail(given.token);
    writeSaved({ email, ...given });
    set({ email });
    void run();
    return "ok";
  } catch (error) {
    console.error(error);
    return "failed";
  }
}

/** Stops backing up. The files already in Drive and the ledger on this phone both stay. */
export function disconnectDrive() {
  clearTimeout(retry);
  localStorage.removeItem(KEY);
  set({ email: null, phase: "idle" });
}
