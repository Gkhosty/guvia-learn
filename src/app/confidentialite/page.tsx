import { Header } from '@/components/ui';

export const metadata = { title: 'Confidentialité' };

const SECTIONS: [string, string][] = [
  ['Ce qui est enregistré', 'Tes réponses, tes séances, tes réglages et la dernière leçon ouverte. Elles restent dans ce navigateur, sur cet appareil.'],
  ['Ce qui n’existe pas', 'Pas de compte, pas de publicité, pas de cookies, pas de mesure d’audience. Guvia Learn n’a pas de serveur qui reçoit ta progression.'],
  ['L’hébergement', 'Le site est hébergé par Cloudflare. Comme tout hébergeur, il reçoit des informations techniques de connexion, par exemple l’adresse IP.'],
  ['La dictée', 'La voix vient de ton appareil ou de ton navigateur. Certaines voix fonctionnent en ligne : la phrase lue est alors envoyée au fournisseur de cette voix.'],
  ['Effacer ou emporter tes données', 'Dans les paramètres, tu peux exporter une sauvegarde, l’importer ou tout effacer. Effacer les données du navigateur supprime aussi ta progression.'],
];

export default function PrivacyPage() {
  return (
    <>
      <Header title="Confidentialité" />
      {SECTIONS.map(([title, text]) => <section key={title} className="card mb-3"><h2 className="font-semibold">{title}</h2><p className="mt-1">{text}</p></section>)}
    </>
  );
}
