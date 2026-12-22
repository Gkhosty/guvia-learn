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

export function ChapterView({ title, sections }: { title: string; sections: Section[] }) {
  return (
    <>
      <Link href="/bibliotheque" className="btn mb-3">← Chapitres</Link>
      <Header title={title} />
      {sections.map((s) => (
        <section key={s.id} className="card mb-3">
          {s.title !== title && <h2 className="mb-2 font-semibold">{s.title}</h2>}
          <p className="muted mb-2 !text-xs">{s.doc ? s.doc.toUpperCase() : 'PDF'} p. {[...new Set(s.blocks.map((b) => b.page))].join('–')}</p>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
    </>
  );
}
