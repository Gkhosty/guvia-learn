'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import type { Section } from '@/lib/types';
import { Blocks } from './Blocks';
import { Tabs } from './ui';

const pagesOf = (s: Section) => [...new Set(s.blocks.map((b) => b.page))];

/** Pages du livret telles qu'imprimées : la mise en page (colonnes, tableaux, schémas) est conservée. */
function BookletPages({ doc, pages }: { doc: string; pages: (number | undefined)[] }) {
  return (
    <div className="space-y-3">
      {pages.map((page) => (
        <a key={page} href={`/livrets/${doc}/${page}.webp`} target="_blank" rel="noopener" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- export statique, images déjà optimisées */}
          <img
            src={`/livrets/${doc}/${page}.webp`}
            alt={`Page ${page} du livret ${doc.toUpperCase()}`}
            width={1100}
            height={1556}
            loading="lazy"
            className="h-auto w-full rounded border border-slate-200 bg-white"
          />
        </a>
      ))}
    </div>
  );
}

export function LessonSections({ path, title, sections }: { path: string; title: string; sections: Section[] }) {
  const { settings: { lessonView }, updateSettings } = useStore();
  const hasPages = sections.some((s) => s.doc);
  useEffect(() => updateSettings({ lastLesson: { path, title } }), [path, title, updateSettings]);

  return (
    <>
      {hasPages && (
        <div className="mb-3 space-y-1">
          <Tabs label="Affichage de la leçon" value={lessonView} onChange={(v) => updateSettings({ lessonView: v })} options={[['page', 'Page du livret'], ['texte', 'Texte']]} />
          <p className="muted">{lessonView === 'page' ? 'Touche une page pour l’agrandir.' : 'Texte extrait du livret : la mise en page peut différer.'}</p>
        </div>
      )}
      {sections.map((s) => (
        <section key={s.id} className="card mb-3">
          {s.title !== title && <h2 className="mb-2 font-semibold">{s.title}</h2>}
          <p className="muted mb-2 !text-xs">{s.doc ? s.doc.toUpperCase() : 'PDF'} p. {pagesOf(s).join('–')}</p>
          {s.doc && lessonView === 'page' ? <BookletPages doc={s.doc} pages={pagesOf(s)} /> : <Blocks blocks={s.blocks} />}
        </section>
      ))}
    </>
  );
}
