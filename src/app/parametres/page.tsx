'use client';
import { useState, type ChangeEvent } from 'react';
import { Header, Tabs } from '@/components/ui';
import { parseBackup } from '@/lib/progress';
import { useSpeech } from '@/lib/speech';
import { useStore } from '@/lib/store';

export default function SettingsPage() {
  const { progress, settings, updateSettings, importProgress, reset, synchronize } = useStore();
  const speech = useSpeech(settings.voice);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<void>, success: string) => {
    setBusy(true);
    setMessage('');
    try {
      await task();
      setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Échec de l’opération.');
    } finally {
      setBusy(false);
    }
  };
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(progress)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `guvia-learn-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void run(async () => importProgress(parseBackup(await file.text())), 'Sauvegarde fusionnée avec ta progression.');
  };

  return (
    <>
      <Header title="Paramètres" />
      {message && <p role="status" className="card mb-3">{message}</p>}
      <section className="card mb-3 space-y-3">
        <h2 className="font-semibold">Apparence et saisie</h2>
        <Tabs label="Thème" value={settings.theme} onChange={(theme) => updateSettings({ theme })} options={[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']]} />
        <p className="muted">Type de clavier (les records sont séparés) :</p>
        <Tabs label="Clavier" value={settings.device} onChange={(device) => updateSettings({ device })} options={[['auto', 'Détection auto'], ['physique', 'Physique'], ['tactile', 'Tactile']]} />
      </section>
      <section className="card mb-3 space-y-3">
        <h2 className="font-semibold">Voix de la dictée</h2>
        <select aria-label="Voix française" value={settings.voice} onChange={(e) => updateSettings({ voice: e.target.value })} className="field">
          <option value="">{speech.voices.length ? 'Voix française par défaut' : 'Aucune voix française détectée'}</option>
          {speech.voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
        </select>
        <button type="button" className="btn" disabled={!speech.supported} onClick={() => speech.speak(['Bonjour, voici la voix de la dictée.'], settings.rate)}>Tester</button>
      </section>
      <section className="card mb-3 space-y-3">
        <h2 className="font-semibold">Sauvegarde</h2>
        <p className="muted">La progression est stockée dans ce navigateur. Exporte-la régulièrement si tu n’actives pas la synchronisation.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={exportData}>Exporter (.json)</button>
          <label className="btn">Importer<input type="file" accept="application/json,.json" className="sr-only" onChange={importFile} /></label>
        </div>
      </section>
      <section className="card mb-3 space-y-3">
        <h2 className="font-semibold">Synchronisation entre appareils</h2>
        <p className="muted">Nécessite une base Postgres sur le serveur (voir le README). Saisis la même clé sur chaque appareil.</p>
        <input type="password" autoComplete="off" aria-label="Clé de synchronisation" placeholder="Clé de synchronisation (SYNC_KEY)" value={settings.syncKey} onChange={(e) => updateSettings({ syncKey: e.target.value.trim() })} className="field" />
        <button type="button" className="btn" disabled={busy || !settings.syncKey} onClick={() => void run(synchronize, 'Synchronisation terminée.')}>{busy ? 'En cours…' : 'Synchroniser'}</button>
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Réinitialisation</h2>
        <button type="button" className="btn border-red-400 text-red-700 dark:text-red-400" disabled={busy}
          onClick={() => { if (window.confirm('Effacer définitivement toute la progression ? Après synchronisation, elle sera aussi effacée sur les autres appareils.')) void run(reset, 'Progression effacée.'); }}>
          Effacer ma progression
        </button>
      </section>
    </>
  );
}
