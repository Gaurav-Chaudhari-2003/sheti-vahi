// Google's sign-in script. It gives a permission for about an hour, and only after a tap.
type TokenReply = { access_token?: string; expires_in?: number | string; scope?: string; error?: string };
type TokenClient = { requestAccessToken(): void };
type Google = {
  accounts: {
    oauth2: {
      initTokenClient(options: {
        client_id: string; scope: string; login_hint?: string; prompt?: string;
        callback: (reply: TokenReply) => void; error_callback: (error: { type?: string }) => void;
      }): TokenClient;
    };
  };
};

/** Only files this app makes. It cannot see anything else in the Drive. */
const SCOPE = "https://www.googleapis.com/auth/drive.file";

let loading: Promise<Google> | null = null;

export function loadGoogle(): Promise<Google> {
  loading ??= new Promise<Google>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve((window as unknown as { google: Google }).google);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Google script did not load"));
    };
    document.head.append(script);
  });
  return loading;
}

export type Permission = { token: string; until: number };
export type PermissionResult = Permission | "closed" | "refused";

/** Must be called from a tap. With a known email Google can skip the account list. */
export async function askPermission(clientId: string, email?: string): Promise<PermissionResult> {
  const google = await loadGoogle();
  return new Promise((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        login_hint: email,
        prompt: email ? "" : "select_account",
        callback: (reply) => {
          // The person can untick the Drive box and still press continue.
          if (!reply.access_token || !reply.scope?.split(" ").includes(SCOPE)) return resolve("refused");
          // A minute early, so it does not run out in the middle of an upload.
          resolve({ token: reply.access_token, until: Date.now() + (Number(reply.expires_in) - 60) * 1000 });
        },
        error_callback: (error) => (error.type === "popup_closed" ? resolve("closed") : reject(new Error(error.type))),
      })
      .requestAccessToken();
  });
}
