import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Blocks } from '@/components/Blocks';
import { Header } from '@/components/ui';
import { course } from '@/lib/content';

export const dynamicParams = false;
export const generateStaticParams = () => [...new Set(course.sections.map((s) => s.chapter))].map((chapitre) => ({ chapitre }));

export default async function ChapterPage({ params }: { params: Promise<{ chapitre: string }> }) {
  const { chapitre } = await params;
  const sections = course.sections.filter((s) => s.chapter === chapitre);
  if (!sections.length) notFound();
  const title = course.chapters.find((c) => c.id === chapitre)?.title ?? 'Présentation et sommaire';
  return (
    <>
      <Link href="/bibliotheque" className="btn mb-3">← Chapitres</Link>
      <Header title={title} />
      {sections.map((s) => (
        <section key={s.id} className="card mb-3">
          {s.title !== title && <h2 className="mb-2 font-semibold">{s.title}</h2>}
          <p className="muted mb-2 !text-xs">PDF p. {[...new Set(s.blocks.map((b) => b.page))].join('–')}</p>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
    </>
  );
}
