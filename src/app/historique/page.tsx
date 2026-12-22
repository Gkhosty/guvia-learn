'use client';
import { useState } from 'react';
import { Header } from '@/components/ui';
import { levelOfSession } from '@/lib/levels';
import { formatDuration } from '@/lib/stats';
import { useStore } from '@/lib/store';

const MODE = { frappe: 'Frappe', dictee: 'Dictée', vocabulaire: 'Vocabulaire', grammaire: 'Grammaire', revision: 'Révision' };

export default function HistoryPage() {
  const { progress } = useStore();
  const [shown, setShown] = useState(50);
  const sessions = [...progress.sessions].reverse();
  return (
    <>
      <Header title="Historique des résultats">{sessions.length} séance(s).</Header>
      {!sessions.length && <p className="card">Aucune séance pour le moment.</p>}
      <ul className="space-y-2">
        {sessions.slice(0, shown).map((s) => (
          <li key={s.id} className="card !p-3">
            <p className="flex justify-between gap-2"><strong>{levelOfSession(s).toUpperCase()} · {MODE[s.mode]}</strong><time className="muted">{new Date(s.ts).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</time></p>
            <p className="text-sm">
              {s.wpm !== null && `${s.wpm} MPM · `}{s.accuracy} % · {s.wordsCorrect} {s.mode === 'frappe' ? 'mot(s) correct(s)' : 'réponse(s) juste(s)'} · {s.errorCount} erreur(s) · {formatDuration(s.durationMs)} · {s.device === 'tactile' ? 'tactile' : 'clavier physique'}
            </p>
          </li>
        ))}
      </ul>
      {sessions.length > shown && <button type="button" className="btn mt-3" onClick={() => setShown(shown + 50)}>Afficher plus</button>}
    </>
  );
}
