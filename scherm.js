// Kleine bouwstenen voor het scherm. Tekst gaat er altijd als tekst in, nooit als html.
export const $ = (id) => document.getElementById(id);
export const el = (soort, eigenschappen = {}, ...kinderen) => {
  const e = document.createElement(soort);
  for (const [k, v] of Object.entries(eigenschappen)) if (v != null) { if (k in e) e[k] = v; else e.setAttribute(k, v); }
  e.append(...echt(kinderen));
  return e;
};
// Laat weg wat leeg of niet van toepassing is, zodat je "voorwaarde && element" kunt schrijven.
const echt = (kinderen) => kinderen.flat().filter((k) => k != null && k !== false && k !== '');
export const vul = (e, ...kinderen) => e.replaceChildren(...echt(kinderen));
export const getal = (n) => n.toLocaleString('nl-NL');
export const vulKeuze = (e, opties, waarde) => { e.replaceChildren(...opties.map(([w, t]) => el('option', { value: w }, t))); e.value = waarde; return e; };
export const knop = (tekst, doe, soort = 'knop open') => el('button', { type: 'button', className: soort, onclick: doe }, tekst);
export function kopieerKnop(tekst, naam = 'Kopieer', soort = 'stil') {
  const k = knop(naam, async () => { try { await navigator.clipboard.writeText(tekst); k.textContent = 'Gekopieerd'; } catch { k.textContent = 'Lukt niet'; } setTimeout(() => { k.textContent = naam; }, 1500); }, soort);
  return k;
}
