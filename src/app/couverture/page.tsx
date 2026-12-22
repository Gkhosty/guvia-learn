'use client';
import { useState } from 'react';
import { Header, Stat, Tabs } from '@/components/ui';
import type { Content } from '@/lib/content';
import { AllContents } from '@/lib/content-loader';
import { AVAILABLE, type AvailableLevel } from '@/lib/levels';
import { useStore } from '@/lib/store';

function Coverage({ contents }: { contents: Content[] }) {
  const { settings } = useStore();
  const [level, setLevel] = useState<AvailableLevel>(settings.level);
  const { course, sentences } = contents.find((c) => c.level === level)!;
  const blocks = course.sections.flatMap((s) => s.blocks);
  const source = course.exercises.filter((e) => e.origin === 'pdf').length;
  const analysed = new Set(course.sections.flatMap((s) => s.blocks.map((b) => `${s.doc}:${b.page}`))).size;
  // Une page des livrets ne contient que l'en-tête et le pied de page : elle est analysée mais sans bloc.
  const empty = course.anomalies.filter((a) => a.sujet === 'Page vide').length;
  return (
    <>
      <Header title="Rapport de couverture">Calculé à partir des données réellement chargées.</Header>
      <div className="mb-3"><Tabs label="Niveau du rapport" value={level} onChange={setLevel} options={AVAILABLE.map((l): [AvailableLevel, string] => [l, l.toUpperCase()])} /></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Documents" value={course.documents?.length ?? 1} />
        <Stat label="Pages analysées" value={`${analysed + empty}/${course.pages}`} />
        <Stat label="Chapitres" value={course.chapters.length} />
        <Stat label="Mots" value={course.words.length} />
        <Stat label="Expressions" value={course.expressions.length} />
        <Stat label="Règles" value={course.rules.length} />
        <Stat label="Exemples" value={course.examples.length} hint={`${sentences.length} textes en frappe/dictée`} />
        <Stat label="Exercices du document" value={source} />
        <Stat label="Exercices générés" value={course.exercises.length - source} />
      </div>
      <section className="card mt-4">
        <h2 className="font-semibold">Lecture des documents</h2>
        <p>{course.coverage
          ? `Contrôle page par page : ${course.coverage.reduce((n, c) => n + c.ecarts, 0)} caractère manquant sur ${course.coverage.reduce((n, c) => n + c.caracteres, 0)}. Les images et pictogrammes ne sont pas repris.`
          : 'Le PDF contient une couche texte complète ; aucun problème de lecture.'}</p>
      </section>
      <section className="card mt-4">
        <h2 className="font-semibold">Points à connaître sur le contenu ({course.anomalies.length})</h2>
        <ul className="list-disc pl-5">{course.anomalies.map((a, i) => <li key={i}><strong>{a.doc ? `${a.doc.toUpperCase()} ` : ''}{a.page ? `p. ${a.page} – ` : ''}{a.sujet}</strong> : {a.note}</li>)}</ul>
      </section>
      <section className="card mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left"><th>{course.documents ? 'Document' : 'Page'}</th><th>Blocs</th><th>Mots</th><th>Exemples</th><th>Exercices</th></tr></thead>
          <tbody>{(course.documents?.map((d) => d.id) ?? Array.from({ length: course.pages }, (_, i) => String(i + 1))).map((key) => {
            const match = (x: { doc?: string; page: number }) => (course.documents ? x.doc === key : x.page === Number(key));
            return (
              <tr key={key} className="border-t border-slate-200 dark:border-slate-800">
                <td>{key.toUpperCase()}</td>
                <td>{course.documents ? course.sections.filter((s) => s.doc === key).reduce((n, s) => n + s.blocks.length, 0) : blocks.filter((b) => b.page === Number(key)).length}</td>
                <td>{course.words.filter(match).length}</td><td>{course.examples.filter(match).length}</td>
                <td>{course.exercises.filter((e) => e.origin === 'pdf' && match(e)).length}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </section>
    </>
  );
}

export default function CoveragePage() {
  return <AllContents>{(contents) => <Coverage contents={contents} />}</AllContents>;
}
