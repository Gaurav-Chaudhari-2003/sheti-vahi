"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { today, yesterday } from "@/lib/dates";
import { fold } from "@/lib/ledger";

type Base = { label: string; value: string; onChange: (value: string) => void; hint?: ReactNode; error?: string };
type Extra = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">;

export function TextField({ label, value, onChange, hint, error, ...rest }: Base & Extra) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${id}-note` : undefined}
        autoComplete="off" {...rest} />
      {(error || hint) && <p id={`${id}-note`} className={error ? "error" : "hint"}>{error ?? hint}</p>}
    </div>
  );
}

export function NumberField(props: Base & Extra) {
  return <TextField inputMode="decimal" {...props} />;
}

export function NoteField({ label, value, onChange, placeholder }: Base & { placeholder?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Chips({ label, options, value, onPick, hideLabel }: {
  label: string; options: string[]; value: string; onPick: (value: string) => void; hideLabel?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="field">
      {!hideLabel && <span className="label" aria-hidden="true">{label}</span>}
      <div className="chips">
        {options.map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={o === value} onClick={() => onPick(o)}>{o}</button>
        ))}
      </div>
    </div>
  );
}

/** Type freely, or tap a name. Typing narrows the names shown. */
export function SuggestField({ options, limit = 8, ...field }: Base & Extra & { options: string[]; limit?: number }) {
  const typed = fold(field.value);
  const exact = options.some((o) => fold(o) === typed);
  const shown = (typed && !exact ? options.filter((o) => fold(o).includes(typed)) : options).slice(0, limit);
  return (
    <div className="field">
      <TextField {...field} />
      {shown.length > 0 && (
        <Chips label={`${field.label}: यादी`} hideLabel options={shown} value={field.value.trim()} onPick={field.onChange} />
      )}
    </div>
  );
}

export function DayField({ label, value, onChange, hint, error }: Base) {
  const quick = [["आज", today()], ["काल", yesterday()]];
  return (
    <div className="field">
      <TextField type="date" label={label} value={value} onChange={onChange} hint={hint} error={error} />
      <div className="chips">
        {quick.map(([name, day]) => (
          <button key={name} type="button" className="chip" aria-pressed={day === value} onClick={() => onChange(day)}>{name}</button>
        ))}
      </div>
    </div>
  );
}
