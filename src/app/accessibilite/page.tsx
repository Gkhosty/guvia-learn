import { Header } from '@/components/ui';

export const metadata = { title: 'Accessibilité' };

export default function AccessibilityPage() {
  return (
    <>
      <Header title="Accessibilité">Objectif visé : WCAG 2.2, niveau AA. Aucun audit officiel n’a été réalisé.</Header>
      <section className="card mb-3">
        <h2 className="font-semibold">Ce qui est en place</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>Navigation au clavier, avec un lien « Aller au contenu » et un contour visible.</li>
          <li>Thème clair ou sombre, et animations réduites si ton appareil le demande.</li>
          <li>Boutons assez grands pour le toucher.</li>
        </ul>
      </section>
      <section className="card">
        <h2 className="font-semibold">Limites connues</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>Les pages de livrets sont des images. La vue « Texte » existe, mais sa mise en page est approximative.</li>
          <li>La dictée dépend des voix françaises installées sur l’appareil.</li>
          <li>Le site n’a pas encore été testé avec un lecteur d’écran.</li>
        </ul>
      </section>
    </>
  );
}
