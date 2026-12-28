"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  backupState, backupStateOnServer, connectDrive, disconnectDrive, prepareConnect, subscribeBackup, type ConnectResult,
} from "@/lib/auto-backup";
import { waitingChanges } from "@/lib/db";
import { formatNumber } from "@/lib/numbers";

export const useBackup = () => useSyncExternalStore(subscribeBackup, backupState, backupStateOnServer);
const useWaiting = () => useLiveQuery(() => waitingChanges()) ?? 0;
const changesOf = (n: number) => (n === 1 ? "1 बदलाचा" : `${formatNumber(n)} बदलांचा`);

/** One line on where the backup stands. Null when it is not connected. */
export function useBackupLine(): string | null {
  const { email, phase } = useBackup();
  const waiting = useWaiting();
  if (!email) return null;
  if (phase === "failed") return "बॅकअप झाला नाही. आपोआप पुन्हा प्रयत्न होईल";
  if (phase === "busy") return "बॅकअप होत आहे…";
  if (waiting === 0) return "सगळ्याचा बॅकअप झाला ✓";
  return phase === "offline" ? `${changesOf(waiting)} बॅकअप इंटरनेट आल्यावर होईल` : `${changesOf(waiting)} बॅकअप बाकी आहे`;
}

const PROBLEMS: Record<Exclude<ConnectResult, "ok" | "closed">, string> = {
  refused: "Drive ची परवानगी मिळाली नाही. पुन्हा दाबा आणि Google च्या पानावर Drive समोर ✓ करा.",
  failed: "जोडता आलं नाही. अ‍ॅप Chrome मध्ये उघडून पुन्हा दाबा.",
};

function ConnectButton({ children }: { children: string }) {
  const [problem, setProblem] = useState("");
  useEffect(() => {
    prepareConnect();
    window.addEventListener("online", prepareConnect);
    return () => window.removeEventListener("online", prepareConnect);
  }, []);
  const connect = async () => {
    setProblem("");
    if (!navigator.onLine) return setProblem("यासाठी इंटरनेट लागेल. इंटरनेट आल्यावर पुन्हा दाबा.");
    const result = await connectDrive();
    if (result === "refused" || result === "failed") setProblem(PROBLEMS[result]);
  };
  return (
    <>
      <button type="button" className="btn" onClick={connect}>{children}</button>
      {problem && <p className="error" role="alert">{problem}</p>}
    </>
  );
}

/** Shown only when something is waiting for the one tap Google asks for. */
export function BackupTap() {
  const { email, phase } = useBackup();
  const waiting = useWaiting();
  if (!email || phase !== "tap" || waiting === 0) return null;
  return (
    <div className="note">
      <p>{changesOf(waiting)} बॅकअप बाकी आहे.</p>
      <ConnectButton>बॅकअप करा</ConnectButton>
    </div>
  );
}

export function AutoBackup() {
  const { email, phase } = useBackup();
  const line = useBackupLine();

  if (email) {
    return (
      <section className="box">
        <h2>Google Drive बॅकअप चालू आहे</h2>
        <p role="status"><strong>{line}</strong></p>
        {phase === "tap" && <ConnectButton>बॅकअप करा</ConnectButton>}
        <p className="hint">खातं: {email}. नवीन फोनवर याच खात्याने जोडलं की सगळ्या नोंदी परत येतील.</p>
        <button type="button" className="btn line" onClick={disconnectDrive}>Drive बॅकअप बंद करा</button>
      </section>
    );
  }
  return (
    <section className="box">
      <h2>Google Drive वर बॅकअप</h2>
      <p>एकदा जोडा. मग बदलांचा बॅकअप तुमच्याच Drive मध्ये होत राहील, आणि फोन हरवला तरी नोंदी परत मिळतील.</p>
      <p className="hint">Google मधूनमधून परवानगी विचारतं, तेव्हा इथे एक बटण दिसेल. हे अ‍ॅप तुमच्या Drive मधल्या बाकी फाइल बघू शकत नाही.</p>
      <ConnectButton>Google Drive जोडा</ConnectButton>
    </section>
  );
}
