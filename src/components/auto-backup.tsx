"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState, useSyncExternalStore } from "react";
import { backupState, backupStateOnServer, signIn, signOut, subscribeBackup } from "@/lib/auto-backup";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/numbers";

export const useBackup = () => useSyncExternalStore(subscribeBackup, backupState, backupStateOnServer);

/** One line on where the backup stands. Null when automatic backup is off. */
export function useBackupLine(): string | null {
  const { account, phase } = useBackup();
  const waiting = useLiveQuery(() => db.outbox.count()) ?? 0;
  if (!account) return null;
  if (phase === "offline") {
    return waiting ? `${waiting === 1 ? "1 बदलाचा" : `${formatNumber(waiting)} बदलांचा`} बॅकअप इंटरनेट आल्यावर होईल` : "इंटरनेट नाही. सगळ्याचा बॅकअप झालेला आहे";
  }
  if (phase === "failed") return "बॅकअप झाला नाही. आपोआप पुन्हा प्रयत्न होईल";
  return phase === "busy" || waiting ? "बॅकअप होत आहे…" : "सगळ्याचा बॅकअप झाला ✓";
}

export function AutoBackup() {
  const { account } = useBackup();
  const line = useBackupLine();
  const [error, setError] = useState("");

  if (account) {
    return (
      <section className="box">
        <h2>आपोआप बॅकअप चालू आहे</h2>
        <p role="status"><strong>{line}</strong></p>
        <p className="hint">खातं: {account.email}. नवीन फोनवर याच खात्याने जोडलं की सगळ्या नोंदी परत येतील.</p>
        <button type="button" className="btn line" onClick={signOut}>आपोआप बॅकअप बंद करा</button>
      </section>
    );
  }

  const connect = async () => {
    setError("");
    if (!navigator.onLine) return setError("जोडण्यासाठी इंटरनेट लागेल. इंटरनेट आल्यावर पुन्हा दाबा.");
    if ((await signIn()) === "failed") setError("जोडता आलं नाही. अ‍ॅप Chrome मध्ये उघडून पुन्हा दाबा.");
  };

  return (
    <section className="box">
      <h2>आपोआप बॅकअप</h2>
      <p>एकदाच Google खात्याने जोडा. मग प्रत्येक बदल आपोआप इंटरनेटवर सेव्ह होईल, आणि फोन हरवला तरी नोंदी परत मिळतील.</p>
      <button type="button" className="btn" disabled={account === undefined} onClick={connect}>Google ने जोडा</button>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
