import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { connectFirestoreEmulator, doc, getFirestore, setDoc, type Firestore } from "firebase/firestore/lite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { cloudFor } from "@/lib/cloud";
import type { CloudRow } from "@/lib/sync";

const apps: FirebaseApp[] = [];
async function person(name: string, signedIn = true): Promise<{ uid: string; store: Firestore }> {
  const app = initializeApp({ projectId: "demo-sheti-vahi", apiKey: "demo" }, `${name}-${Date.now()}`);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const store = getFirestore(app);
  connectFirestoreEmulator(store, "127.0.0.1", 8080);
  if (!signedIn) return { uid: "", store };
  const token = JSON.stringify({ sub: `${name}-${Date.now()}`, email: `${name}@example.test`, email_verified: true });
  return { uid: (await signInWithCredential(auth, GoogleAuthProvider.credential(token))).user.uid, store };
}

const row = (id: string, updatedAt = 1): CloudRow => ({ id, table: "entries", updatedAt, data: { id, cost: 5 } });
let me: Awaited<ReturnType<typeof person>>;
let other: Awaited<ReturnType<typeof person>>;
beforeAll(async () => {
  me = await person("me");
  other = await person("other");
});
afterAll(() => Promise.all(apps.map(deleteApp)));

it("keeps my rows and gives back only what is new", async () => {
  const mine = cloudFor(me.store, me.uid);
  await mine.push([row("a"), { ...row("b"), data: null }]);
  const first = await mine.pull(0);
  expect(first.rows.map((r) => [r.id, r.data])).toEqual(expect.arrayContaining([["a", { id: "a", cost: 5 }], ["b", null]]));
  expect(first.cursor).toBeGreaterThan(0);
  expect((await mine.pull(first.cursor + 120_000)).rows).toEqual([]);
});

it("lets nobody else read or write them", async () => {
  await cloudFor(me.store, me.uid).push([row("secret")]);
  const nobody = await person("nobody", false);
  for (const store of [other.store, nobody.store]) {
    await expect(cloudFor(store, me.uid).pull(0)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(cloudFor(store, me.uid).push([row("x")])).rejects.toMatchObject({ code: "permission-denied" });
  }
  await expect(setDoc(doc(me.store, "elsewhere", "x"), { a: 1 })).rejects.toMatchObject({ code: "permission-denied" });
});

it("refuses an older change over a newer one, and odd shapes", async () => {
  const mine = cloudFor(me.store, me.uid);
  await mine.push([row("n", 10)]);
  await expect(mine.push([row("n", 9)])).rejects.toMatchObject({ code: "permission-denied" });
  await mine.push([row("n", 11)]);
  await expect(mine.push([{ ...row("t"), table: "other" as "crops" }])).rejects.toMatchObject({ code: "permission-denied" });
});
