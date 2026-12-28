import type { BackupFile, Store } from "./sync";

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

/** Google no longer accepts the permission: it ran out, or was taken back. */
export class NeedsPermission extends Error {}

async function call(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  if (response.status === 401) throw new NeedsPermission();
  if (!response.ok) throw new Error(`Drive ${response.status}`);
  return response;
}

export async function driveEmail(token: string): Promise<string> {
  const { user } = await (await call(token, `${API}/about?fields=user(emailAddress)`)).json();
  return user.emailAddress;
}

/** Backup files in the person's own Drive. The app can see only files it made there. */
export function driveStore(token: string): Store {
  return {
    async list() {
      const files: BackupFile[] = [];
      let pageToken = "";
      do {
        const params = new URLSearchParams({
          q: "trashed = false and appProperties has { key='app' and value='sheti-vahi' }",
          fields: "nextPageToken,files(id,md5Checksum,appProperties)",
          pageSize: "100",
        });
        if (pageToken) params.set("pageToken", pageToken);
        const page = await (await call(token, `${API}/files?${params}`)).json();
        for (const f of page.files) files.push({ fileId: f.id, device: f.appProperties.device, version: f.md5Checksum });
        pageToken = page.nextPageToken ?? "";
      } while (pageToken);
      return files;
    },
    async read(fileId) {
      return (await call(token, `${API}/files/${fileId}?alt=media`)).text();
    },
    async create(device, text) {
      const about = {
        name: `शेती वही बॅकअप ${device.slice(0, 4)}.txt`,
        description: "शेती वही अ‍ॅपचा आपोआप बॅकअप. ही फाइल काढू नका.",
        mimeType: "text/plain",
        appProperties: { app: "sheti-vahi", device },
      };
      const body = new FormData();
      body.append("metadata", new Blob([JSON.stringify(about)], { type: "application/json" }));
      body.append("file", new Blob([text], { type: "text/plain" }));
      await call(token, `${UPLOAD}/files?uploadType=multipart&fields=id`, { method: "POST", body });
    },
    async update(fileId, text) {
      await call(token, `${UPLOAD}/files/${fileId}?uploadType=media&fields=id`, {
        method: "PATCH", body: text, headers: { "Content-Type": "text/plain" },
      });
    },
  };
}
