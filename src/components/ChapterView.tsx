import Link from 'next/link';
import type { Course, Section } from '@/lib/types';
import { LessonSections } from './LessonSections';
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

export interface LessonLink { id: string; title: string }

export function ChapterView({ id, title, sections, previous, next }: { id: string; title: string; sections: Section[]; previous?: LessonLink; next?: LessonLink }) {
  const link = (target: LessonLink, label: string, primary = false) => (
    <Link href={`/bibliotheque/${target.id}`} className={`${primary ? 'btn-primary ml-auto' : 'btn'} !h-auto max-w-full flex-col !items-start py-2 text-left`}>
      <span className="text-xs">{label}</span><span>{target.title}</span>
    </Link>
  );
  return (
    <>
      <Link href="/bibliotheque" className="btn mb-3">← Chapitres</Link>
      <Header title={title} />
      <LessonSections key={id} path={`/bibliotheque/${id}`} title={title} sections={sections} />
      {(previous || next) && (
        <nav aria-label="Leçons voisines" className="flex flex-wrap justify-between gap-2">
          {previous && link(previous, '← Précédent')}
          {next && link(next, 'Suivant →', true)}
        </nav>
      )}
    </>
  );
}
