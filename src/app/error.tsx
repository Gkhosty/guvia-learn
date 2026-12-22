'use client';
import { useEffect } from 'react';
import { Header } from '@/components/ui';

export default function ErrorPage({ error }: { error: Error }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert">
      <Header title="Une erreur est survenue">Ta progression déjà enregistrée reste dans ce navigateur.</Header>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Recharger la page</button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement complet voulu après une erreur */}
        <a href="/" className="btn">Retour à l’accueil</a>
      </div>
    </div>
  );
}
