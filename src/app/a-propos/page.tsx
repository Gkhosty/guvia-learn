import Link from 'next/link';
import { Logo } from '@/components/Brand';
import { Header } from '@/components/ui';
import { APP_NAME, TAGLINE } from '@/lib/brand';

export const metadata = { title: 'À propos' };

const SECTIONS: [string, string][] = [
  ['Ce qu’est Guvia Learn', 'Une application web d’entraînement au français : lecture des supports de cours, exercices corrigés, dictée, vitesse de frappe, vocabulaire et révision espacée.'],
  ['Pourquoi elle existe', 'Pour transformer des cours en PDF, difficiles à travailler sur un téléphone, en exercices interactifs dont on peut suivre les résultats.'],
  ['Sa mission', 'Permettre à chacun d’apprendre le français et de progresser à son rythme.'],
  ['À qui elle s’adresse', 'Aux adultes qui apprennent le français, en autonomie ou en complément d’une formation, du niveau A2 au niveau B2 aujourd’hui.'],
  ['Les niveaux', 'A2 Élémentaire, B1 Intermédiaire et B2 Intermédiaire avancé sont disponibles. C1 Autonome et C2 Maîtrise arriveront quand leurs contenus seront prêts.'],
  ['Les modes d’entraînement', 'Frappe (mots, phrases, paragraphes, avec chronomètre), dictée lue par la voix de ton appareil, vocabulaire, exercices de grammaire et de conjugaison, révision de tes erreurs, bibliothèque des cours.'],
  ['Comment fonctionnent les corrections', 'Ta réponse est comparée mot à mot au corrigé du cours : orthographe, accents, majuscules, ponctuation, mots oubliés ou en trop sont signalés. Une autre formulation correcte peut être refusée. Les productions libres ne sont pas corrigées automatiquement : tu compares avec un modèle et tu t’évalues.'],
  ['Le suivi de la progression', 'Chaque réponse est enregistrée dans ce navigateur. Le tableau de bord sépare les niveaux. Les paramètres permettent d’exporter et d’importer une sauvegarde.'],
  ['La méthode de révision', 'Un élément réussi revient après 1, 3, 7 puis 14 jours. Une erreur le remet à réviser immédiatement.'],
];
const STEPS = ['Choisis ton niveau (A2, B1 ou B2) en haut de l’écran.', 'Sélectionne un chapitre dans la bibliothèque ou une séance.', 'Choisis un mode d’entraînement.', 'Effectue les exercices.', 'Consulte les corrections.', 'Suis ta progression dans le tableau de bord.', 'Révise tes erreurs dans « Révision ».'];
const FAQ: [string, string][] = [
  ['Faut-il créer un compte ?', 'Non. La progression reste dans le navigateur de cet appareil.'],
  ['Puis-je changer de niveau ?', 'Oui, à tout moment. La progression de chaque niveau est conservée séparément.'],
  ['La dictée ne produit aucun son.', 'L’application utilise la voix française de ton appareil. Vérifie qu’elle est installée et que le volume est activé. Sans voix, une dictée visuelle est proposée.'],
  ['Comment retrouver ma progression sur un autre appareil ?', 'Exporte une sauvegarde depuis les paramètres, puis importe-la sur l’autre appareil.'],
  ['Les résultats ont-ils une valeur officielle ?', 'Non. Guvia Learn est une plateforme d’entraînement, pas un organisme de certification. Elle ne délivre ni DELF, ni DALF, ni aucun diplôme.'],
];

export default function AboutPage() {
  return (
    <>
      <section className="mb-5 rounded-2xl bg-[#05060a] p-5 text-center text-white"><Logo className="mx-auto w-40" /><p className="mt-2 text-slate-300">{TAGLINE}</p></section>
      <Header title={`À propos de ${APP_NAME}`}>Développé par Guvia.</Header>
      {SECTIONS.map(([title, text]) => <section key={title} className="card mb-3"><h2 className="font-semibold">{title}</h2><p className="mt-1">{text}</p></section>)}
      <section className="card mb-3">
        <h2 className="font-semibold">Comment ça marche ?</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
        <Link href="/" className="btn-primary mt-3">Commencer</Link>
      </section>
      <section className="card mb-3">
        <h2 className="font-semibold">Questions fréquentes</h2>
        {FAQ.map(([q, a]) => <details key={q} className="border-b border-slate-200 py-2 last:border-0 dark:border-slate-800"><summary className="cursor-pointer py-1 font-medium">{q}</summary><p className="mt-1">{a}</p></details>)}
      </section>
      <section className="card">
        <h2 className="font-semibold">Sources pédagogiques</h2>
        <p className="mt-1">A2 : « Livret d’autonomie FLE A2 », modules 1 à 4, Emmaüs Solidarité. B1 : « Objectif B1 », cahiers 1 à 4, Emmaüs Solidarité. B2 : « Cours DELF B2 – Guide de préparation ». Les contenus restent la propriété de leurs auteurs.</p>
        <Link href="/couverture" className="btn mt-3">Rapport de couverture des contenus</Link>
      </section>
    </>
  );
}
