// De rij met filters boven de leads: elk filter is een knop met een lijstje vinkjes en het aantal bedrijven erachter.
import { FILTERS } from './leads.js';
import { el, getal } from './scherm.js';

export function maakFilters(plek, wijzig) {
  let vakken = [], alles = false;
  const dicht = (behalve) => { for (const v of vakken) if (v.vak !== behalve) v.vak.open = false; };
  const meer = el('button', { type: 'button', className: 'keuze meerfilters', onclick: () => { alles = !alles; laatZien(); } });
  function laatZien() {
    for (const v of vakken) v.vak.hidden = v.filter.meer && !alles && !v.aan;
    meer.textContent = alles ? 'Minder filters' : 'Meer filters'; meer.setAttribute('aria-expanded', String(alles));
  }
  // Een lijstje dat aan de rechterkant buiten beeld valt, klapt naar links open.
  const pas = (vak, lijst) => { vak.classList.remove('links'); if (vak.open && lijst.getBoundingClientRect().right > document.documentElement.clientWidth - 12) vak.classList.add('links'); };
  addEventListener('pointerdown', (e) => dicht(vakken.find((v) => v.vak.contains(e.target))?.vak));
  plek.addEventListener('keydown', (e) => { const v = vakken.find((x) => x.vak.open); if (e.key === 'Escape' && v) { v.vak.open = false; v.kop.focus(); } });

  return {
    // extra: de keuzes die uit de gegevens komen, zoals de provincies en wie ermee bezig is.
    bouw(extra) {
      vakken = FILTERS.map((filter) => {
        const kop = el('summary', { className: 'keuze' }), opties = (extra[filter.id] ?? filter.opties).map(([id, naam]) => {
          const vink = el('input', { type: 'checkbox', value: id }), tel = el('span', { className: 'telling' }), regel = el('label', { className: 'optie' }, vink, el('span', {}, naam), tel);
          vink.onchange = () => wijzig(filter.id, opties.filter((o) => o.vink.checked).map((o) => o.id));
          return { id, naam, vink, tel, regel };
        });
        const wis = el('button', { type: 'button', className: 'actie', onclick: () => { wijzig(filter.id, []); kop.focus(); } }, 'Wis dit filter');
        const lijst = el('div', { className: 'opties', role: 'group', 'aria-label': filter.naam }, filter.uitleg && el('p', { className: 'hint' }, filter.uitleg), opties.map((o) => o.regel), wis);
        const vak = el('details', { className: 'filter' }, kop, lijst); vak.ontoggle = () => { if (vak.open) dicht(vak); pas(vak, lijst); };
        return { filter, vak, kop, opties, wis, aan: false };
      });
      plek.replaceChildren(...vakken.map((v) => v.vak), meer); laatZien();
    },
    bij(keuze, telling) {
      for (const v of vakken) {
        const gekozen = v.opties.filter((o) => keuze[v.filter.id]?.includes(o.id)); v.aan = gekozen.length > 0;
        v.kop.textContent = !v.aan ? v.filter.naam : gekozen.length === 1 ? `${v.filter.naam}: ${gekozen[0].naam}` : `${v.filter.naam}: ${gekozen.length} gekozen`;
        v.kop.classList.toggle('aan', v.aan); v.wis.hidden = !v.aan;
        for (const o of v.opties) { const n = telling[v.filter.id][o.id] ?? 0; o.vink.checked = gekozen.includes(o); o.tel.textContent = getal(n); o.regel.classList.toggle('nul', !n && !o.vink.checked); }
      }
      laatZien();
    },
  };
}
