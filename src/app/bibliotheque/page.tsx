import Link from 'next/link';
import { Header } from '@/components/ui';
import { course } from '@/lib/content';

export default function LibraryPage() {
  const chapters = [{ id: 'ch0', title: 'Présentation et sommaire', page: 1 }, ...course.chapters];
  return (
    <>
      <Header title="Bibliothèque">Le texte intégral du PDF, chapitre par chapitre.</Header>
      <ul className="space-y-2">
        {chapters.map((c) => (
          <li key={c.id}><Link href={`/bibliotheque/${c.id}`} className="card flex justify-between gap-2 hover:border-indigo-400"><span>{c.title}</span><span className="muted shrink-0">p. {c.page}</span></Link></li>
        ))}
      </ul>
    </>
  );
}
