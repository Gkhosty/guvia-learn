import { Fragment, type ReactNode } from 'react';
import { ERROR_LABELS, type Correction } from '@/lib/correction';

export const Header = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="mb-5"><h1 className="text-2xl font-bold">{title}</h1>{children && <p className="muted mt-1">{children}</p>}</header>
);

export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <div className="card min-w-0 !p-2 sm:!p-3"><p className="muted truncate !text-xs">{label}</p><p className="text-base font-bold whitespace-nowrap tabular-nums sm:text-xl">{value}</p>{hint && <p className="muted !text-xs">{hint}</p>}</div>
);

export const Progress = ({ value, total, label }: { value: number; total: number; label: string }) => {
  const percent = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between gap-2 text-sm"><span>{label}</span><span className="tabular-nums">{value}/{total} · {percent} %</span></div>
      <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-2 rounded-full bg-indigo-600 transition-all dark:bg-indigo-400" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
};

export function Tabs<T extends string | number>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto p-0.5 wide:flex-wrap">
      {options.map(([v, text]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)} className={`btn shrink-0 whitespace-nowrap ${v === value ? 'btn-active' : ''}`}>{text}</button>)}
    </div>
  );
}

/** Rend les marqueurs *exemple* et **mot visé** du contenu. */
export const Rich = ({ text }: { text: string }) => (
  <>{text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, i) => (
    part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part.startsWith('*') ? <em key={i} className="text-indigo-800 dark:text-indigo-300">{part.slice(1, -1)}</em>
        : <Fragment key={i}>{part}</Fragment>
  ))}</>
);

export function DiffView({ result, given, explanation }: { result: Correction; given: string; explanation?: string }) {
  const line = (side: 'given' | 'expected') => result.diffs.filter((d) => d[side]).map((d, i) => (
    <Fragment key={i}>
      <span className={d.type ? (side === 'given' ? 'rounded bg-red-200 px-0.5 dark:bg-red-900' : 'rounded bg-emerald-200 px-0.5 dark:bg-emerald-900') : ''}>{d[side]}</span>
      {d[side].endsWith("'") ? '' : ' '}
    </Fragment>
  ));
  return (
    <div role="status" className={`mt-4 rounded-xl border p-4 ${result.correct ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40' : 'border-red-400 bg-red-50 dark:bg-red-950/40'}`}>
      <p className="font-semibold">{result.correct ? '✅ Correct' : `❌ ${result.errors.length} erreur${result.errors.length > 1 ? 's' : ''}`}</p>
      <p className="mt-2"><span className="muted">Ta réponse : </span>{given ? line('given') : <em>(vide)</em>}</p>
      <p><span className="muted">Réponse correcte : </span>{line('expected')}</p>
      {!result.correct && (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {result.diffs.filter((d) => d.type).map((d, i) => <li key={i}><strong>{ERROR_LABELS[d.type!]}</strong> — {d.detail}</li>)}
        </ul>
      )}
      {explanation && <p className="mt-2 text-sm">💡 {explanation}</p>}
    </div>
  );
}

export function BarChart({ title, data, unit }: { title: string; data: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="card">
      <figcaption className="mb-3 font-semibold">{title}</figcaption>
      {data.length === 0 ? <p className="muted">Aucune donnée pour le moment.</p> : (
        <ul className="flex h-40 items-end gap-1">
          {data.map((d) => (
            <li key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${d.label} : ${d.value} ${unit}`}>
              <span className="text-[10px] tabular-nums">{d.value}</span>
              <span className="w-full max-w-10 rounded-t bg-indigo-500" style={{ height: `${(d.value / max) * 70}%` }} />
              <span className="muted w-full truncate text-center !text-[10px]">{d.label}</span>
              <span className="sr-only">{unit}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
