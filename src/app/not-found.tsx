import Link from 'next/link';
import { Header } from '@/components/ui';

export const metadata = { title: 'Page introuvable' };

export default function NotFound() {
  return (
    <>
      <Header title="Page introuvable">Cette adresse n’existe pas ou n’existe plus.</Header>
      <div className="flex flex-wrap gap-2">
        <Link href="/" className="btn-primary">Retour à l’accueil</Link>
        <Link href="/bibliotheque" className="btn">Voir les leçons</Link>
      </div>
    </>
  );
}
