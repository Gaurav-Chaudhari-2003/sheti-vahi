"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentType } from "react";

export type Query = { id: string | null; pik: string | null };

function Reader({ page: Page }: { page: ComponentType<Query> }) {
  const params = useSearchParams();
  const id = params.get("id");
  const pik = params.get("pik");
  // A new address is a new form, never the old one with old text in it.
  return <Page key={`${pik}/${id}`} id={id} pik={pik} />;
}

/** Records are named in ?id= because a static site cannot have a page per record. */
export function withQuery(page: ComponentType<Query>) {
  return function QueryPage() {
    return (
      <Suspense fallback={null}>
        <Reader page={page} />
      </Suspense>
    );
  };
}
