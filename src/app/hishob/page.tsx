"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { cropTitle, SaleRow } from "@/components/rows";
import { Cover, CropTabs, NotFound } from "@/components/shell";
import { withQuery, type Query } from "@/components/with-query";
import { db } from "@/lib/db";
import { costByKind, newestFirst, result } from "@/lib/ledger";
import { formatMoney } from "@/lib/numbers";

function AccountsPage({ id }: Query) {
  const data = useLiveQuery(async () => ({
    crop: id ? await db.crops.get(id) : undefined,
    entries: id ? await db.entries.where("cropId").equals(id).toArray() : [],
    sales: id ? await db.sales.where("cropId").equals(id).toArray() : [],
  }), [id]);
  if (!data) return null;
  const { crop, entries, sales } = data;
  if (!crop) return <NotFound what="पीक" />;

  const r = result(entries, sales);
  const kinds = costByKind(entries);
  const most = kinds[0]?.amount ?? 1;
  const perAcre = crop.acres ? r.cost / crop.acres : null;

  return (
    <>
      <Cover title={cropTitle(crop)} sub="लागले किती, मिळाले किती" back="/" />
      <CropTabs id={crop.id} on="hishob" />
      <main className="page">
        <div className="pad">
          <div className="sums">
            <div className="sum"><span>एकूण खर्च</span><strong>{formatMoney(r.cost)}</strong></div>
            {perAcre !== null && <div className="sum hint"><span>एकरी खर्च</span><strong>{formatMoney(Math.round(perAcre))}</strong></div>}
            <div className="sum"><span>मालाचे मिळाले</span><strong>{formatMoney(r.income)}</strong></div>
            {sales.length > 0 ? (
              <div className={`sum verdict ${r.profit < 0 ? "loss" : "gain"}`}>
                <span>{r.profit < 0 ? "तोटा" : "नफा"}{r.percent !== null && ` (खर्चाच्या ${Math.abs(r.percent)}%)`}</span>
                <strong>{formatMoney(Math.abs(r.profit))}</strong>
              </div>
            ) : (
              <p className="hint">माल विकल्यावर इथे नफा किंवा तोटा दिसेल.</p>
            )}
          </div>

          {kinds.length > 0 && (
            <section className="field">
              <h2 className="label">खर्च कशावर झाला</h2>
              <ul className="kinds">
                {kinds.map((k) => (
                  <li key={k.kind}>
                    <div className="sum">
                      <span>{k.kind} <small>{Math.round(k.share * 100)}%</small></span>
                      <strong>{formatMoney(k.amount)}</strong>
                    </div>
                    <div className="track" aria-hidden="true"><i style={{ width: `${(k.amount / most) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {sales.length > 0 && <h2 className="label">विक्री</h2>}
        </div>
        {newestFirst(sales).map((s) => <SaleRow key={s.id} sale={s} crop={crop} />)}
      </main>
      <div className="dock">
        <Link className="btn wide" href={`/vikri?pik=${crop.id}`}><Icon name="plus" />माल विकला</Link>
      </div>
    </>
  );
}

export default withQuery(AccountsPage);
