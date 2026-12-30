// De regels van het overzicht, los van het scherm zodat ze te testen zijn.
export const KANALEN = [
  { id: 'app_nummer', naam: 'WhatsApp of mobiel', kort: 'App' },
  { id: 'mail', naam: 'Mail', kort: 'Mail' },
  { id: 'instagram', naam: 'Instagram', kort: 'Insta' },
  { id: 'linkedin', naam: 'LinkedIn', kort: 'LinkedIn' },
];

export const PAST = {
  best: { naam: 'Past het best', scores: ['A', 'B'] },
  misschien: { naam: 'Misschien', scores: ['C'] },
  onbeoordeeld: { naam: 'Nog niet beoordeeld', scores: [null] },
  niet: { naam: 'Past niet', scores: ['nee'] },
};
export const pastBij = (lead) => Object.keys(PAST).find((k) => PAST[k].scores.includes(lead.pas_score ?? null)) ?? 'onbeoordeeld';

export const SOORTEN = {
  vloerenlegger: 'Vloerenlegger', vloerenwinkel: 'Vloerenwinkel', stoffeerder: 'Stoffeerder', tegelzetter: 'Tegelzetter',
  traprenovatie: 'Traprenovatie', vloer_overig: 'Vloer, overig', bouw_algemeen: 'Bouw algemeen', overig: 'Overig', geen_vloer: 'Geen vloer',
};

export const MEERVOUD = {
  vloerenlegger: 'Vloerenleggers', vloerenwinkel: 'Vloerenwinkels', stoffeerder: 'Stoffeerders', tegelzetter: 'Tegelzetters',
  traprenovatie: 'Traprenovatie', vloer_overig: 'Vloer, overig', bouw_algemeen: 'Bouw algemeen', overig: 'Overig', geen_vloer: 'Geen vloer',
};

const kaal = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Waar je op kunt filteren. Elk filter kent een paar keuzes; `waarde` zegt bij welke keuzes een bedrijf hoort.
const getal = (t) => { const n = Number.parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const TYPE = { 1: 'zelfstandig', 3: 'personeel', 4: 'winkel', 6: 'valtaf' };
export const FILTERS = [
  { id: 'past', naam: 'Past bij ons', opties: Object.entries(PAST).map(([k, v]) => [k, v.naam]), waarde: (l) => [pastBij(l)], uitleg: 'Wat niet past, zie je alleen als je het aanvinkt.' },
  { id: 'kanaal', naam: 'Bereikbaar via', opties: [...KANALEN.map((k) => [k.id, k.naam]), ['geen', 'Geen van deze']], waarde: (l) => { const k = KANALEN.filter((x) => l[x.id]).map((x) => x.id); return k.length ? k : ['geen']; } },
  { id: 'regio', naam: 'Provincie', opties: [], waarde: (l) => [l.regio || 'onbekend'] },
  { id: 'contact', naam: 'Contact', opties: [['niets', 'Nog geen bericht'], ['concept', 'Concept'], ['goedgekeurd', 'Goedgekeurd'], ['verstuurd', 'Verstuurd'], ['gereageerd', 'Gereageerd'], ['afgemeld', 'Afgemeld'], ['gebeld', 'Eerder gebeld']], waarde: (l) => [l.stand ?? 'niets', ...(l.eerder_op ? ['gebeld'] : [])] },
  { id: 'rechtsvorm', naam: 'Rechtsvorm', opties: [['eenmanszaak', 'Eenmanszaak'], ['vof', 'Vof'], ['bv', 'Bv'], ['anders', 'Anders'], ['onbekend', 'Nog onbekend']], waarde: (l) => [l.rechtsvorm ?? 'onbekend'] },
  { id: 'type', naam: 'Type bedrijf', meer: true, opties: [['zelfstandig', 'Zelfstandige'], ['personeel', 'Met personeel'], ['winkel', 'Winkel of inrichter'], ['valtaf', 'Ander werk'], ['onbekend', 'Nog onbekend']], waarde: (l) => [TYPE[String(l.pas_categorie ?? '')[0]] ?? 'onbekend'] },
  { id: 'pvc', naam: 'Legt pvc', meer: true, opties: [['zeker', 'Zeker'], ['waarschijnlijk', 'Waarschijnlijk'], ['nee', 'Nee'], ['onbekend', 'Nog onbekend']], waarde: (l) => [['zeker', 'waarschijnlijk', 'nee'].includes(l.pas_pvc) ? l.pas_pvc : 'onbekend'] },
  { id: 'cijfer', naam: 'Google-cijfer', meer: true, opties: [['top', '4,5 of hoger'], ['goed', '4,0 tot 4,5'], ['lager', 'Lager dan 4,0'], ['geen', 'Geen cijfer']], waarde: (l) => { const n = getal(l.google_score); return [n == null ? 'geen' : n >= 4.5 ? 'top' : n >= 4 ? 'goed' : 'lager']; } },
  { id: 'reviews', naam: 'Reviews', meer: true, opties: [['veel', '50 of meer'], ['flink', '10 tot 50'], ['weinig', '1 tot 10'], ['geen', 'Geen reviews']], waarde: (l) => { const n = getal(l.reviews) ?? 0; return [n >= 50 ? 'veel' : n >= 10 ? 'flink' : n > 0 ? 'weinig' : 'geen']; } },
  { id: 'oordeel', naam: 'Beoordeeld', meer: true, opties: [['zelf', 'Door ons'], ['vanzelf', 'Alleen automatisch'], ['niet', 'Nog niet']], waarde: (l) => [l.oordeel ? 'zelf' : pastBij(l) === 'onbeoordeeld' ? 'niet' : 'vanzelf'] },
  { id: 'website', naam: 'Website', meer: true, opties: [['ja', 'Heeft een website'], ['nee', 'Geen website bekend']], waarde: (l) => [l.website ? 'ja' : 'nee'] },
  { id: 'kvk', naam: 'KvK', meer: true, opties: [['opgeheven', 'Opgeheven volgens de KvK'], ['geen', 'Geen melding']], waarde: (l) => [opgeheven(l) ? 'opgeheven' : 'geen'] },
  { id: 'wie', naam: 'Bij wie', meer: true, opties: [], waarde: (l) => [l.door ?? 'niemand'] },
];

// Een klik die een paar filters tegelijk zet.
export const SNEL = [
  { naam: 'Alles', keuze: {} },
  { naam: 'Beste kansen', keuze: { past: ['best'], kanaal: KANALEN.map((k) => k.id), contact: ['niets'] } },
  { naam: 'Nog beoordelen', keuze: { past: ['onbeoordeeld'] } },
  { naam: 'Rechtsvorm uitzoeken', keuze: { past: ['best', 'misschien'], rechtsvorm: ['onbekend'] } },
  { naam: 'Eerder gebeld', keuze: { contact: ['gebeld'] } },
];
const gekozen = (keuze) => FILTERS.filter((f) => keuze[f.id]?.length);
export const zelfde = (a, b) => FILTERS.every((f) => [...(a[f.id] ?? [])].sort().join() === [...(b[f.id] ?? [])].sort().join());
export const aantalFilters = (keuze) => gekozen(keuze).length;

// Binnen een filter telt elke keuze mee (Limburg of Brabant); verschillende filters gelden samen (Limburg en een bv).
// De telling zegt per keuze hoeveel bedrijven je ziet als je hem aanvinkt, met de andere filters aan.
export function doorzoek(leads, keuze = {}) {
  const woorden = kaal(keuze.zoek).split(/\s+/).filter(Boolean), telling = Object.fromEntries(FILTERS.map((f) => [f.id, {}])), gevonden = [];
  for (const l of leads) {
    if (woorden.length) { const tekst = kaal([l.naam, l.plaats, l.eigenaar, l.mail, l.mail_2, l.telefoon, l.website].join(' ')); if (!woorden.every((w) => tekst.includes(w))) continue; }
    const mis = [], waarden = {};
    for (const f of FILTERS) {
      const w = waarden[f.id] = f.waarde(l), k = keuze[f.id];
      if (k?.length ? !w.some((x) => k.includes(x)) : f.id === 'past' && w[0] === 'niet') mis.push(f.id);
      if (mis.length > 1) break;
    }
    if (mis.length > 1) continue;
    for (const f of mis.length ? FILTERS.filter((x) => x.id === mis[0]) : FILTERS) for (const w of waarden[f.id]) telling[f.id][w] = (telling[f.id][w] ?? 0) + 1;
    if (!mis.length) gevonden.push(l);
  }
  return { gevonden, telling };
}
export const filter = (leads, keuze) => doorzoek(leads, keuze).gevonden;

// De filters staan in het adres, zodat verversen en de terugknop ze bewaren. De zoektekst niet: dat kan een naam zijn.
export function naarAdres(keuze, orde = 'past', soort = 'vloerenlegger') {
  const p = new URLSearchParams();
  if (soort !== 'vloerenlegger') p.set('soort', soort || 'alle');
  for (const f of gekozen(keuze)) p.set(f.id, keuze[f.id].join(','));
  if (orde !== 'past') p.set('orde', orde);
  return p.size ? `?${p}` : '';
}
export function uitAdres(vraag) {
  const p = new URLSearchParams(vraag), soort = p.get('soort');
  return { keuze: Object.fromEntries(FILTERS.filter((f) => p.get(f.id)).map((f) => [f.id, p.get(f.id).split(',').filter((w) => !f.opties.length || f.opties.some(([o]) => o === w))]).filter(([, w]) => w.length)),
    orde: Object.hasOwn(ORDES, p.get('orde')) ? p.get('orde') : 'past', soort: soort === 'alle' ? '' : Object.hasOwn(SOORTEN, soort) ? soort : 'vloerenlegger' };
}

const VOLGORDE = ['best', 'misschien', 'onbeoordeeld', 'niet'];
const opNaam = (a, b) => (a.naam ?? '').localeCompare(b.naam ?? '', 'nl'), hoogst = (veld) => (a, b) => (getal(b[veld]) ?? -1) - (getal(a[veld]) ?? -1);
export const ORDES = {
  past: { naam: 'Past het best eerst', op: (a, b) => VOLGORDE.indexOf(pastBij(a)) - VOLGORDE.indexOf(pastBij(b)) || (a.pas_score ?? '').localeCompare(b.pas_score ?? '') },
  reviews: { naam: 'Meeste reviews eerst', op: hoogst('reviews') },
  cijfer: { naam: 'Hoogste cijfer eerst', op: (a, b) => hoogst('google_score')(a, b) || hoogst('reviews')(a, b) },
  plaats: { naam: 'Op plaats', op: (a, b) => (a.plaats || 'zzz').localeCompare(b.plaats || 'zzz', 'nl') },
  naam: { naam: 'Op naam', op: () => 0 },
};
export const sorteer = (leads, orde = 'past') => [...leads].sort((a, b) => ORDES[orde].op(a, b) || opNaam(a, b));

// Wat we weten over ongevraagd benaderen. Zie besluiten/006-benaderen.md.
export function magHet(lead) {
  if (lead.rechtsvorm === 'eenmanszaak' || lead.rechtsvorm === 'vof') return { kort: 'Eerst toestemming', uitleg: 'Een eenmanszaak of vof die geen klant is, mag je alleen een bericht sturen met toestemming of een andere wettelijke reden.', kleur: 'stop' };
  if (lead.rechtsvorm === 'bv') return { kort: 'Nog kiezen', uitleg: 'Een bv is minder beschermd, maar WhatsApp zelf vraagt ook hier vooraf toestemming. Besluit 006 bepaalt wat we doen.', kleur: 'grijs' };
  return { kort: 'Eerst uitzoeken', uitleg: 'We weten niet zeker of dit een eenmanszaak, vof of bv is. Zoek dat eerst op bij de KvK.', kleur: 'grijs' };
}

// De KvK noemt dit bedrijf opgeheven. Soms gaat het verder onder een nieuwe inschrijving, dus we laten het staan met een waarschuwing.
export const opgeheven = (lead) => /opgeheven/i.test(lead.pas_reden ?? '');

// Alleen echte webadressen worden een link; de gegevens komen van websites van anderen.
export function veiligeLink(adres) {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(adres) ? adres : `https://${adres}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}

// De stand komt uit een eigen lijst: een bedrijf dat daar niet in staat, heeft nog niets gehad.
export function metStand(leads, standen) {
  const kaart = new Map(standen.map((s) => [s.lead_id, s]));
  return leads.map((l) => ({ ...l, stand: 'niets', kanalen: null, door: null, wie: null, reactie: null, eerder: null, eerder_op: null, via_dubbel: false, samen: null, ...kaart.get(l.id) }));
}
