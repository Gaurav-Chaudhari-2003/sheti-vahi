"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "./icons";

/** True only when the page before this one was also ours, so "back" never leaves the app. */
function canGoBack(): boolean {
  const { navigation } = window as { navigation?: { canGoBack: boolean } };
  return navigation ? navigation.canGoBack : window.history.length > 1;
}

/** Goes back to where the person came from, or to `fallback` when the page was opened directly. */
export function useLeave(fallback: string) {
  const router = useRouter();
  return () => (canGoBack() ? router.back() : router.replace(fallback));
}

export function Cover({ title, sub, back, action }: { title: string; sub?: string; back?: string; action?: ReactNode }) {
  const leave = useLeave(back ?? "/");
  return (
    <header className="cover">
      {back && (
        <button type="button" className="icon-btn" onClick={leave} aria-label="मागे">
          <Icon name="back" />
        </button>
      )}
      <div className="cover-text">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </header>
  );
}

const TABS = [
  { href: "/", label: "माझी पिकं", icon: "book" },
  { href: "/shodh", label: "शोधा", icon: "search" },
  { href: "/backup", label: "बॅकअप", icon: "save" },
] as const;

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="मुख्य">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}>
          <Icon name={t.icon} />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function CropTabs({ id, on }: { id: string; on: "pik" | "hishob" }) {
  return (
    <nav className="tabs" aria-label="पिकाची पानं">
      <Link href={`/pik?id=${id}`} replace aria-current={on === "pik" ? "page" : undefined}>वही</Link>
      <Link href={`/hishob?id=${id}`} replace aria-current={on === "hishob" ? "page" : undefined}>हिशोब</Link>
    </nav>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <>
      <Cover title={what} back="/" />
      <main className="page">
        <div className="empty">
          <h2>{what} सापडलं नाही</h2>
          <p>कदाचित ते काढून टाकलं असेल.</p>
          <Link className="btn" href="/">माझी पिकं बघा</Link>
        </div>
      </main>
    </>
  );
}

/** Asks once more in place before deleting. */
export function DeleteButton({ label, warning, onDelete }: { label: string; warning: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <button type="button" className="btn danger wide" onClick={() => setAsking(true)}>{label}</button>;
  }
  return (
    <div className="box" role="alert">
      <p>{warning}</p>
      <div className="pair">
        <button type="button" className="btn line" onClick={() => setAsking(false)}>नको, राहू द्या</button>
        <button type="button" className="btn danger" onClick={onDelete}>हो, काढा</button>
      </div>
    </div>
  );
}
