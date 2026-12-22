import type { Section } from '@/lib/types';
import { Rich } from './ui';

export function Blocks({ blocks }: { blocks: Section['blocks'] }) {
  return (
    <div className="space-y-3">
      {blocks.map((b) => {
        if (b.type === 'text') return <p key={b.id} id={b.id}><Rich text={b.text} /></p>;
        if (b.type === 'list') return <ul key={b.id} id={b.id} className="list-disc pl-5">{b.items.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>;
        return (
          <div key={b.id} id={b.id} className="overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-sm">
              <thead><tr>{b.head.map((h, i) => <th key={i} className="border border-slate-300 bg-slate-100 p-2 text-left dark:border-slate-700 dark:bg-slate-800">{h}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border border-slate-300 p-2 align-top whitespace-pre-line dark:border-slate-700"><Rich text={c} /></td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
