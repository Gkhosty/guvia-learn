'use client';
import Link from 'next/link';
import { Header } from '@/components/ui';
import { LevelContent, useContent } from '@/lib/content-loader';
import { useStore } from '@/lib/store';
import type { Content } from '@/lib/content';

function Library({ content: { course, level } }: { content: Content }) {
  const row = (id: string, title: string, hint: string) => (
    <li key={id}><Link href={`/bibliotheque/${id}`} className="card flex justify-between gap-2 !p-3 hover:border-indigo-400"><span className="min-w-0">{title}</span><span className="muted shrink-0">{hint}</span></Link></li>
  );
  if (level === 'b2') {
    const chapters = [{ id: 'ch0', title: 'Présentation et sommaire', page: 1 }, ...course.chapters];
    return (
      <>
        <Header title="Bibliothèque B2">Le texte intégral du PDF, chapitre par chapitre.</Header>
        <ul className="space-y-2">{chapters.map((c) => row(c.id, c.title, `p. ${c.page}`))}</ul>
      </>
    );
  }
  return (
    <>
      <Header title={`Bibliothèque ${course.niveau}`}>Le texte intégral des livrets, module par module.</Header>
      {course.chapters.map((c) => {
        const seances = course.rules.filter((r) => r.chapter === c.id);
        return (
          <section key={c.id} className="mb-5">
            <h2 className="mb-2 font-semibold">{c.title}</h2>
            <ul className="space-y-2">
              {row(`${c.id}-intro`, 'Ouverture, repères, bilan et mémo', '')}
              {seances.map((r, i) => row(`${c.id}-s${i + 1}`, `Séance ${i + 1} · ${r.seance}`, `p. ${course.sections.find((s) => s.doc === c.id && s.seance === i + 1)!.page}`))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

const Current = () => <Library content={useContent()} />;

export default function LibraryPage() {
  const { settings } = useStore();
  return <LevelContent key={settings.level}><Current /></LevelContent>;
}
