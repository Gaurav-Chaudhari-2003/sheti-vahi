"use client";

import { useEffect } from "react";
import { watchInstall } from "@/lib/install";

export function AppBoot() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sw.js`).catch(console.error);
    }
    return watchInstall();
  }, []);
  return null;
}
