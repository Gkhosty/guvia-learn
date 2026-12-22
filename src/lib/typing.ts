export interface WordSpan { start: number; end: number; status: 'correct' | 'incorrect' | 'current' | 'pending' }

/** Compte les caractères saisis et fautifs entre deux états du champ (les fautes corrigées restent comptées). */
export function countKeystrokes(previous: string, next: string, target: string) {
  let p = 0;
  while (p < previous.length && previous[p] === next[p]) p++;
  let s = 0;
  while (s < previous.length - p && s < next.length - p && previous.at(-1 - s) === next.at(-1 - s)) s++;
  let typed = 0;
  let wrong = 0;
  for (let i = p; i < next.length - s; i++) {
    typed++;
    if (next[i] !== target[i]) wrong++;
  }
  return { typed, wrong };
}

export function wordSpans(target: string, typed: string): WordSpan[] {
  return [...target.matchAll(/\S+/g)].map((m) => {
    const start = m.index;
    const end = start + m[0].length;
    const complete = typed.length > end || (typed.length === end && end === target.length);
    const status = complete
      ? typed.slice(start, end) === m[0] && (end === target.length || typed[end] === ' ') ? 'correct' : 'incorrect'
      : typed.length >= start ? 'current' : 'pending';
    return { start, end, status };
  });
}

export const correctChars = (target: string, typed: string) =>
  [...typed].reduce((n, c, i) => n + (c === target[i] ? 1 : 0), 0);

/** MPM normalisés : 5 caractères corrects = 1 mot. Ignoré sous 1 s pour éviter des valeurs absurdes. */
export const wpm = (chars: number, ms: number) => (ms < 1000 ? 0 : Math.round(chars / 5 / (ms / 60000)));
export const accuracy = (typed: number, wrong: number) => (typed === 0 ? 100 : Math.round(((typed - wrong) / typed) * 100));
