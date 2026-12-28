import { initializeApp, type FirebaseOptions } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import {
  collection, connectFirestoreEmulator, doc, getDocs, getFirestore, orderBy, query, serverTimestamp, Timestamp, where, writeBatch,
  type Firestore,
} from "firebase/firestore/lite";
import { TABLES } from "./db";
import type { Cloud, CloudRow } from "./sync";

// Loaded only when a Firebase project is configured (see auto-backup.ts).

/** Two writes can land slightly out of order, so each read starts a little before the last one ended. */
const OVERLAP = 60_000;

/** One account's rows at accounts/{uid}/rows/{id}. firestore.rules lets nobody else in. */
export function cloudFor(store: Firestore, uid: string): Cloud {
  const rows = collection(store, "accounts", uid, "rows");
  return {
    async pull(since) {
      const from = Timestamp.fromMillis(Math.max(0, since - OVERLAP));
      const found = await getDocs(query(rows, where("savedAt", ">", from), orderBy("savedAt")));
      let cursor = since;
      const list: CloudRow[] = [];
      for (const d of found.docs) {
        const { table, updatedAt, data, savedAt } = d.data();
        cursor = Math.max(cursor, (savedAt as Timestamp).toMillis());
        if (TABLES.includes(table)) list.push({ id: d.id, table, updatedAt, data });
      }
      return { rows: list, cursor };
    },
    async push(list) {
      const batch = writeBatch(store);
      for (const { id, table, updatedAt, data } of list) {
        batch.set(doc(rows, id), { table, updatedAt, data, savedAt: serverTimestamp() });
      }
      await batch.commit();
    },
  };
}

export type Account = { uid: string; email: string };

export function openCloud(config: FirebaseOptions, emulator: boolean) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const store = getFirestore(app);
  auth.languageCode = "mr";
  if (emulator) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(store, "127.0.0.1", 8080);
  }
  return {
    watch: (fn: (account: Account | null) => void) =>
      onAuthStateChanged(auth, (user) => fn(user && { uid: user.uid, email: user.email ?? "" })),
    signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => signOut(auth),
    rowsOf: (uid: string) => cloudFor(store, uid),
  };
}
