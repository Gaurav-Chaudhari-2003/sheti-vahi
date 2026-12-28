import { db, onLocalChange } from "./db";
import { connect, syncOnce } from "./sync";
import type { Account, openCloud } from "./cloud";

const config = process.env.NEXT_PUBLIC_FIREBASE_CONFIG;

/** False until a Firebase project is set up. The app then works as before, with backup files only. */
export const hasCloud = Boolean(config);

export type BackupState = {
  /** undefined while we are still finding out. */
  account: Account | null | undefined;
  phase: "idle" | "busy" | "offline" | "failed";
};

const START: BackupState = { account: undefined, phase: "idle" };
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

let cloud: ReturnType<typeof openCloud> | null = null;
let running = false;
let again = false;
let failures = 0;
let retry: ReturnType<typeof setTimeout> | undefined;

/** Sends every waiting change now. Called after each change, on opening, and when the network returns. */
async function run() {
  const { account } = state;
  if (!cloud || !account) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  clearTimeout(retry);
  set({ phase: "busy" });
  try {
    do {
      again = false;
      const rows = cloud.rowsOf(account.uid);
      // One tab at a time, so two open tabs do not send the same rows.
      await navigator.locks.request("sheti-vahi-backup", async () => {
        await connect(db, account.uid);
        await syncOnce(db, rows);
      });
    } while (again);
    failures = 0;
    set({ phase: "idle" });
  } catch (error) {
    console.warn("backup will be tried again", error);
    set({ phase: navigator.onLine ? "failed" : "offline" });
    retry = setTimeout(run, Math.min(5_000 * 2 ** failures++, 300_000));
  } finally {
    running = false;
  }
}

export function startAutoBackup() {
  if (!config) return () => {};
  const whenSeen = () => document.visibilityState === "visible" && void run();
  const stopListening = onLocalChange(() => void run());
  window.addEventListener("online", run);
  document.addEventListener("visibilitychange", whenSeen);
  let stopWatching = () => {};
  let stopped = false;
  import("./cloud")
    .then(({ openCloud }) => {
      if (stopped) return;
      cloud ??= openCloud(JSON.parse(config), process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "1");
      stopWatching = cloud.watch((account) => {
        set({ account, phase: "idle" });
        void run();
      });
    })
    .catch(console.error);
  return () => {
    stopped = true;
    stopWatching();
    stopListening();
    clearTimeout(retry);
    window.removeEventListener("online", run);
    document.removeEventListener("visibilitychange", whenSeen);
  };
}

export type SignInResult = "ok" | "closed" | "failed";

export async function signIn(): Promise<SignInResult> {
  if (!cloud) return "failed";
  try {
    await cloud.signIn();
    return "ok";
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "closed";
    console.error(error);
    return "failed";
  }
}

export const signOut = () => cloud?.signOut();
