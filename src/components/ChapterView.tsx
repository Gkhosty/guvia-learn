import Link from 'next/link';
import type { Course, Section } from '@/lib/types';
import { Blocks } from './Blocks';
import { Header } from './ui';

/** Identifiants : `ch3` (B2), `a2-m1-intro` ou `a2-m1-s3` (livrets). */
export function chapterContent(course: Course, id: string): { title: string; sections: Section[] } {
  const booklet = id.match(/^([a-z]\d-m\d)-(?:intro|s(\d+))$/);
  if (!booklet) {
    return { title: course.chapters.find((c) => c.id === id)?.title ?? 'Présentation et sommaire', sections: course.sections.filter((s) => s.chapter === id) };
  }
  const [, doc, number] = booklet;
  const seance = Number(number ?? 0);
  const module = course.chapters.find((c) => c.id === doc)?.title ?? '';
  const rule = course.rules.filter((r) => r.chapter === doc)[seance - 1];
  return {
    title: seance ? `Séance ${seance} · ${rule?.seance ?? ''}` : module,
    sections: course.sections.filter((s) => s.doc === doc && s.seance === seance),
  };
}

export const chapterIds = (course: Course): string[] => course.documents
  ? course.chapters.flatMap((c) => [`${c.id}-intro`, ...course.rules.filter((r) => r.chapter === c.id).map((_, i) => `${c.id}-s${i + 1}`)])
  : [...new Set(course.sections.map((s) => s.chapter))];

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

export function ChapterView({ title, sections }: { title: string; sections: Section[] }) {
  return (
    <>
      <Link href="/bibliotheque" className="btn mb-3">← Chapitres</Link>
      <Header title={title} />
      {sections.map((s) => (
        <section key={s.id} className="card mb-3">
          {s.title !== title && <h2 className="mb-2 font-semibold">{s.title}</h2>}
          <p className="muted mb-2 !text-xs">{s.doc ? s.doc.toUpperCase() : 'PDF'} p. {pagesOf(s).join('–')}</p>
          {s.doc ? (
            <>
              <BookletPages doc={s.doc} pages={pagesOf(s)} />
              <details className="mt-3">
                <summary className="cursor-pointer font-medium">Version texte</summary>
                <div className="mt-2">
                  <Blocks blocks={s.blocks} />
                </div>
              </details>
            </>
          ) : (
            <Blocks blocks={s.blocks} />
          )}
        </section>
      ))}
    </>
  );
}
