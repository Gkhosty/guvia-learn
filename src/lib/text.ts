/** Neutralise les substitutions des claviers mobiles (apostrophe courbe, points de suspension, espaces insécables). */
export const normalizeInput = (s: string) =>
  s.normalize('NFC').replace(/[’‘]/g, "'").replace(/…/g, '...').replace(/[\u00a0\u202f]/g, ' ');

export const collapse = (s: string) => normalizeInput(s).replace(/\s+/g, ' ').trim();
export const stripAccents = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');
export const countWords = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
