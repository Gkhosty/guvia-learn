import { notFound } from 'next/navigation';
import { chapterContent, chapterIds, ChapterView } from '@/components/ChapterView';
import a2 from '@/data/a2.json';
import b1 from '@/data/b1.json';
import b2 from '@/data/delf-b2.json';
import type { Course } from '@/lib/types';

// Composant serveur : seules les sections affichées sont envoyées au navigateur.
const A2 = a2 as unknown as Course;
const B1 = b1 as unknown as Course;
const B2 = b2 as Course;
const courseOf = (id: string) => (id.startsWith('a2-') ? A2 : id.startsWith('b1-') ? B1 : B2);

export const dynamicParams = false;
export const generateStaticParams = () => [A2, B1, B2].flatMap(chapterIds).map((chapitre) => ({ chapitre }));

export async function generateMetadata({ params }: { params: Promise<{ chapitre: string }> }) {
  const { chapitre } = await params;
  return { title: chapterContent(courseOf(chapitre), chapitre).title };
}

export default async function ChapterPage({ params }: { params: Promise<{ chapitre: string }> }) {
  const { chapitre } = await params;
  const content = chapterContent(courseOf(chapitre), chapitre);
  if (!content.sections.length) notFound();
  const course = courseOf(chapitre);
  const ids = chapterIds(course);
  const index = ids.indexOf(chapitre);
  const neighbour = (id: string | undefined) => (id ? { id, title: chapterContent(course, id).title } : undefined);
  return <ChapterView id={chapitre} {...content} previous={neighbour(ids[index - 1])} next={neighbour(ids[index + 1])} />;
}
