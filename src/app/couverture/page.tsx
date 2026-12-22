import { Header, Stat } from '@/components/ui';
import { course, sentences } from '@/lib/content';

export default function CoveragePage() {
  const blocks = course.sections.flatMap((s) => s.blocks);
  const pdf = course.exercises.filter((e) => e.origin === 'pdf').length;
  const pages = Array.from({ length: course.pages }, (_, i) => i + 1);
  return (
    <>
      <Header title="Rapport de couverture du PDF">Calculé à partir des données réellement chargées.</Header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Pages analysées" value={`${new Set(blocks.map((b) => b.page)).size}/${course.pages}`} />
        <Stat label="Chapitres" value={course.chapters.length} />
        <Stat label="Mots" value={course.words.length} />
        <Stat label="Expressions" value={course.expressions.length} />
        <Stat label="Règles" value={course.rules.length} />
        <Stat label="Exemples" value={course.examples.length} hint={`${sentences.length} phrases en frappe/dictée`} />
        <Stat label="Exercices du PDF" value={`${pdf}/28`} />
        <Stat label="Exercices générés" value={course.exercises.length - pdf} />
      </div>
      <section className="card mt-4">
        <h2 className="font-semibold">Non interactif</h2>
        <p>Méthodes, modèles, sujets d’oral et planning : consultables dans la bibliothèque, sans exercice noté.</p>
        <p className="mt-2">Problèmes de lecture : aucun ; le PDF contient une couche texte complète.</p>
      </section>
      <section className="card mt-4">
        <h2 className="font-semibold">Points à connaître sur le contenu</h2>
        <ul className="list-disc pl-5">{course.anomalies.map((a, i) => <li key={i}><strong>{a.page ? `p. ${a.page} – ` : ''}{a.sujet}</strong> : {a.note}</li>)}</ul>
      </section>
      <section className="card mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left"><th>Page</th><th>Blocs</th><th>Mots</th><th>Exemples</th><th>Exercices</th></tr></thead>
          <tbody>{pages.map((p) => (
            <tr key={p} className="border-t border-slate-200 dark:border-slate-800">
              <td>{p}</td><td>{blocks.filter((b) => b.page === p).length}</td><td>{course.words.filter((w) => w.page === p).length}</td>
              <td>{course.examples.filter((e) => e.page === p).length}</td><td>{course.exercises.filter((e) => e.origin === 'pdf' && e.page === p).length}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </>
  );
}
