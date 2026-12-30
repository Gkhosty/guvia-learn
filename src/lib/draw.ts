import { shuffle } from './civique';

const PREFIX = 'fr-b2-vus-';
type Box = Pick<Storage, 'getItem' | 'setItem'>;

function read(box: Box, key: string): string[] {
  try {
    const value: unknown = JSON.parse(box.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Tire `count` éléments sans remise : tous passent une fois avant qu'un élément revienne,
 * y compris d'une visite à l'autre. `deck` identifie la liste (niveau et type de texte).
 */
export function draw<T>(deck: string, items: T[], keyOf: (item: T) => string, count = 1, box: Box = localStorage): T[] {
  const unique = [...new Map(items.map((item) => [keyOf(item), item])).values()];
  const key = PREFIX + deck;
  let seen = read(box, key);
  const known = new Set(seen);
  let chosen = shuffle(unique.filter((item) => !known.has(keyOf(item)))).slice(0, count);
  if (chosen.length < count) {
    // Nouveau tour : on évite de reproposer tout de suite les derniers éléments montrés.
    const recent = new Set([...chosen.map(keyOf), ...seen.slice(-count)]);
    chosen = chosen.concat(shuffle(unique.filter((item) => !recent.has(keyOf(item)))).slice(0, count - chosen.length));
    seen = [];
  }
  try {
    box.setItem(key, JSON.stringify([...seen, ...chosen.map(keyOf)]));
  } catch {
    // Stockage plein ou bloqué : le tirage reste possible, sans mémoire.
  }
  return chosen;
}

export function clearDecks() {
  for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
}
