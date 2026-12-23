import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { Header } from '@/components/ui';
import { CIVIC, PRACTICE, REVIEW } from '@/lib/nav';

export const metadata = { title: 'Exercices' };

export default function PracticePage() {
  return (
    <>
      <Header title="Exercices">Choisis une façon de t’entraîner. Le niveau se change en haut de l’écran.</Header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {[...PRACTICE, { ...REVIEW, hint: 'Revoir ce que tu as raté' }, CIVIC].map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="card flex min-h-20 items-center gap-4 hover:border-indigo-400">
              <Icon name={l.icon} className="size-7 text-indigo-600 dark:text-indigo-300" />
              <span><span className="block font-semibold">{l.label}</span><span className="muted">{l.hint}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
