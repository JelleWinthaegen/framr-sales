// Het venster van een bedrijf: wat we weten, wie ermee bezig is, de geschiedenis en wat je nu kunt doen.
import { PAST, SOORTEN as BEDRIJFSOORT, magHet, opgeheven, pastBij, veiligeLink } from './leads.js';
import { GRONDSLAGEN, KANAAL, REACTIES, SOORTEN, STANDEN, UITKOMSTEN, adresVoor, dagVan, datum, kanaalNaam, magKanalen, nogInvullen, splitsTekst, uitkomstNaam, volgendeSoort } from './berichten.js';
import { haal, voegToe, wijzig } from './verbinding.js';
import { $, el, knop, kopieerKnop, vul, vulKeuze } from './scherm.js';

const MAILREGEL = 'Mail aan een nieuw bedrijf gaat altijd vanuit framr-one.nl, nooit vanuit framr.one.';
let nu = null; // Het open dossier: { lead, geschiedenis, formulier, fout, omgeving }

// zojuist: het bedrijf dat net beoordeeld is, zodat je dat nog kunt terugdraaien.
export async function openDossier(lead, omgeving, zojuist = null) {
  nu = { lead, geschiedenis: null, formulier: null, fout: '', omgeving, zojuist };
  teken(); $('detail').scrollTop = 0;
  if (!$('detail').open) $('detail').showModal();
  await haalGeschiedenis();
}
async function haalGeschiedenis() {
  const dit = nu;
  try {
    // Staat het bedrijf dubbel in de lijst, dan hoort de geschiedenis van de andere vermelding er ook bij.
    const ids = dit.lead.samen ?? [dit.lead.id];
    const g = await haal(`lead_geschiedenis?select=*&lead_id=in.(${ids.join(',')})&order=wanneer.desc`);
    if (dit === nu) { nu.geschiedenis = g; teken(); }
  } catch (f) { if (dit === nu) { nu.fout = f.message; teken(); } }
}

// Doet een wijziging, haalt daarna alles opnieuw op en laat een fout zien waar je hem ziet.
async function doe(werk, e) {
  const dit = nu, knoppen = $('detail').querySelectorAll('button');
  for (const k of knoppen) k.disabled = true;
  try {
    await werk();
    if (dit !== nu) return;
    nu.fout = ''; nu.formulier = null;
    nu.lead = await nu.omgeving.ververs(nu.lead.id) ?? nu.lead;
    await haalGeschiedenis();
  } catch (f) {
    if (dit !== nu) return;
    for (const k of knoppen) k.disabled = false;
    const plek = e?.target?.closest?.('form, .kaart')?.querySelector('.fout') ?? $('dossierfout');
    plek.textContent = f.message; plek.scrollIntoView({ block: 'nearest' });
  }
}
const fout = () => el('p', { className: 'fout', role: 'alert' });
const veld = (naam, invoer) => el('label', {}, naam, invoer);
const keuze = (opties, waarde, extra = {}) => vulKeuze(el('select', extra), opties, waarde);
const formulier = (f) => { nu.formulier = f; teken(); $('detail').querySelector('form textarea, form select')?.focus(); };

// Past dit bedrijf bij ons? Kom je uit de lijst, dan ga je na een oordeel meteen door naar het volgende bedrijf.
const OORDEEL = { past: 'Past', past_niet: 'Past niet' };
async function beoordeel(lead, wat, e, terug = false) {
  const dit = nu, { omgeving } = nu, straks = !terug && wat !== 'open' ? omgeving.volgende?.(lead.id) : null, knoppen = $('detail').querySelectorAll('button');
  for (const k of knoppen) k.disabled = true;
  try {
    await voegToe('lead_oordelen', { lead_id: lead.id, oordeel: wat });
    const vers = await omgeving.ververs1(lead.id) ?? lead;
    if (dit !== nu || !$('detail').open) return;
    await openDossier(straks ?? vers, omgeving, straks && { lead: vers, wat, vorig: lead.oordeel ?? 'open' });
    $('detail-naam').focus();
  } catch (f) { if (dit !== nu) return; for (const k of knoppen) k.disabled = false; e.target.closest('.kaart').querySelector('.fout').textContent = f.message; }
}
function oordeelKaart() {
  const { lead: l, omgeving, zojuist: z } = nu, straks = omgeving.volgende?.(l.id), site = veiligeLink(l.website);
  const keus = (wat) => { const k = knop(OORDEEL[wat], (e) => beoordeel(l, wat, e)); k.setAttribute('aria-pressed', String(l.oordeel === wat)); return k; };
  const voorstel = `${PAST[pastBij({ pas_score: l.pas_voorstel })].naam}${l.pas_reden ? `: ${l.pas_reden}` : ''}`;
  return el('div', { className: 'kaart oordeel' },
    z && el('p', { className: 'zojuist' }, `${z.lead.naam || 'Het vorige bedrijf'}: ${OORDEEL[z.wat].toLowerCase()}. `, knop('Terugdraaien', (e) => beoordeel(z.lead, z.vorig, e, true), 'stil')),
    el('h3', {}, 'Past dit bedrijf bij ons?'),
    l.oordeel && el('p', {}, el('b', {}, OORDEEL[l.oordeel]), `, volgens ${l.oordeel_door} op ${datum(l.oordeel_op)}. `, knop('Haal oordeel weg', (e) => beoordeel(l, 'open', e), 'stil')),
    el('p', { className: 'hint' }, `Automatisch: ${voorstel}`), fout(),
    el('div', { className: 'rij' }, site && el('a', { className: 'stil', href: site, target: '_blank', rel: 'noopener noreferrer nofollow' }, 'Bekijk de website'), straks && knop('Sla over', async () => { await openDossier(straks, omgeving); $('detail-naam').focus(); }, 'stil'), keus('past_niet'), keus('past')));
}

function berichtFormulier(f) {
  const { lead, geschiedenis } = nu, bestaand = f.bericht;
  const kanalen = bestaand ? [bestaand.kanaal] : magKanalen(lead);
  const kanaal = keuze(kanalen.map((k) => [k, KANAAL[k].naam]), kanalen[0], { disabled: Boolean(bestaand) });
  const variant = el('select'), tekst = el('textarea', { rows: 7, required: true, value: bestaand?.tekst ?? '' }), onderwerp = el('input', { value: bestaand?.onderwerp ?? '' });
  const grondslag = keuze(Object.entries(GRONDSLAGEN), bestaand?.grondslag ?? (lead.rechtsvorm === 'bv' ? 'rechtspersoon' : 'onbekend'));
  const soort = el('p', { className: 'hint' }), vanaf = el('p', { className: 'hint' }, MAILREGEL), vakOnderwerp = veld('Onderwerp', onderwerp), vakTekst = veld('Vaste tekst', variant);
  const bij = () => {
    const passend = nu.omgeving.teksten().filter((t) => t.kanaal === kanaal.value && t.actief);
    vulKeuze(variant, [['', 'Eigen tekst'], ...passend.map((t) => [t.id, t.naam])], '');
    vakOnderwerp.hidden = vanaf.hidden = kanaal.value !== 'email'; vakTekst.hidden = Boolean(bestaand) || !passend.length;
    soort.textContent = SOORTEN[bestaand?.soort ?? volgendeSoort(geschiedenis ?? [], kanaal.value)];
  };
  kanaal.onchange = bij; bij();
  variant.onchange = () => { const t = nu.omgeving.teksten().find((x) => x.id === variant.value); if (!t) return; const s = splitsTekst(t.sjabloon); tekst.value = s.tekst; if (s.onderwerp) onderwerp.value = s.onderwerp; };
  const form = el('form', { className: 'kaart' }, el('h3', {}, bestaand ? 'Bericht aanpassen' : 'Bericht maken'), soort,
    el('div', { className: 'twee' }, veld('Kanaal', kanaal), vakTekst), vanaf, vakOnderwerp, veld('Tekst', tekst), veld('Waarom mogen we ze benaderen?', grondslag), el('p', { className: 'hint' }, 'Zonder reden kan een eerste bericht niet op verstuurd, zie besluit 006.'), fout(),
    el('div', { className: 'rij' }, knop('Annuleren', () => formulier(null)), el('button', { className: 'knop' }, 'Opslaan als concept')));
  form.onsubmit = (e) => {
    e.preventDefault();
    const velden = { tekst: tekst.value.trim(), onderwerp: onderwerp.value.trim() || null, grondslag: grondslag.value };
    doe(() => (bestaand ? wijzig('berichten', 'id', bestaand.id, velden)
      : voegToe('berichten', { lead_id: lead.id, kanaal: kanaal.value, soort: volgendeSoort(nu.geschiedenis ?? [], kanaal.value), ...(variant.value && { variant_id: variant.value }), ...velden })), e);
  };
  return form;
}

function reactieFormulier(f) {
  const afmelding = f.wat === 'afmelding';
  const soort = keuze(Object.entries(REACTIES), 'interesse'), tekst = el('textarea', { rows: 3 }), opnieuw = el('input', { type: 'date', min: dagVan(new Date()) });
  const kanaal = keuze(Object.entries(KANAAL).map(([k, v]) => [k, v.naam]), 'email'), vakOpnieuw = veld('Opnieuw contact vanaf', opnieuw);
  vakOpnieuw.hidden = true; soort.onchange = () => { vakOpnieuw.hidden = soort.value !== 'later'; };
  const form = el('form', { className: 'kaart' }, el('h3', {}, afmelding ? 'Afmelding vastleggen' : `Reactie op het bericht via ${kanaalNaam(f.bericht.kanaal)}`),
    afmelding ? el('p', { className: 'hint' }, 'Dit bedrijf krijgt hierna nooit meer een bericht. Dat kun je niet terugdraaien.') : null,
    veld(afmelding ? 'Kanaal' : 'Soort reactie', afmelding ? kanaal : soort), vakOpnieuw, veld('Wat zeiden ze? (mag leeg)', tekst), fout(),
    el('div', { className: 'rij' }, knop('Annuleren', () => formulier(null)), el('button', { className: 'knop' }, 'Vastleggen')));
  form.onsubmit = (e) => {
    e.preventDefault();
    const t = tekst.value.trim() || null;
    doe(() => voegToe('reacties', afmelding ? { lead_id: nu.lead.id, kanaal: kanaal.value, soort: 'afmelding', tekst: t }
      : { bericht_id: f.bericht.id, lead_id: nu.lead.id, kanaal: f.bericht.kanaal, soort: soort.value, tekst: t, ...(soort.value === 'later' && opnieuw.value && { opnieuw_op: opnieuw.value }) }), e);
  };
  return form;
}

// Een handeling die je niet terug kunt draaien, vraagt een tweede klik.
function zekerKnop(tekst, vraag, werk, soort) {
  const k = knop(tekst, (e) => { if (k.dataset.zeker) return doe(werk, e); k.dataset.zeker = 'ja'; k.textContent = vraag; k.classList.add('zeker'); }, soort);
  return k;
}
function klaarKaart(b) {
  const { lead, omgeving } = nu, zet = (status) => () => wijzig('berichten', 'id', b.id, { status });
  const adres = adresVoor(b.kanaal, lead, b), startsein = omgeving.startsein();
  return el('div', { className: 'kaart' },
    el('p', { className: 'kaartkop' }, el('b', {}, `${SOORTEN[b.soort]} via ${kanaalNaam(b.kanaal)}`), el('span', { className: `stand ${b.stand}` }, STANDEN[b.stand]), el('small', {}, `${b.wie ?? ''}, ${GRONDSLAGEN[b.grondslag]?.toLowerCase()}`)),
    b.onderwerp && el('p', {}, el('b', {}, b.onderwerp)), el('p', { className: 'bericht' }, b.tekst),
    b.stand === 'goedgekeurd' && !startsein && el('p', { className: 'hint' }, 'Versturen kan pas na het startsein van Jelle.'),
    b.stand === 'goedgekeurd' && startsein && b.kanaal === 'email' && b.soort !== 'antwoord' && el('p', { className: 'hint' }, MAILREGEL), fout(),
    el('div', { className: 'rij' }, zekerKnop('Laat vervallen', 'Zeker weten?', zet('vervallen'), 'stil'), knop('Aanpassen', () => formulier({ wat: 'bericht', bericht: b }), 'stil'),
      ...(b.stand === 'concept' ? [knop('Goedkeuren', (e) => doe(async () => { const open = nogInvullen(`${b.onderwerp ?? ''}\n${b.tekst}`); if (open) throw new Error(`Vul eerst ${open} in.`); await zet('goedgekeurd')(); }, e), 'knop')]
        : startsein ? [kopieerKnop(b.tekst, 'Kopieer tekst', 'knop open'), adres && el('a', { className: 'knop open', href: adres, target: '_blank', rel: 'noopener noreferrer' }, KANAAL[b.kanaal].open),
          zekerKnop('Ik heb hem verstuurd', 'Ja, hij is weg', zet('verstuurd'), 'knop')] : [])));
}

function gebeurtenis(g) {
  const kop = { bericht: `${SOORTEN[g.soort]} via ${kanaalNaam(g.kanaal)}`, reactie: `Reactie: ${REACTIES[g.soort]?.toLowerCase()}`, eerder: `Eerder contact: ${uitkomstNaam(g.soort ?? g.kanaal)}` }[g.wat];
  let extra = null;
  if (g.wat === 'bericht' && g.stand === 'verstuurd' && !nu.geschiedenis.some((r) => r.bericht_id === g.id && r.soort !== 'automatisch')) extra = knop('Reactie vastleggen', () => formulier({ wat: 'reactie', bericht: g }), 'stil');
  if (g.wat === 'reactie' && !['afmelding', 'automatisch'].includes(g.soort)) {
    const s = keuze(Object.entries(UITKOMSTEN), g.leidt_tot); s.onchange = (e) => doe(() => wijzig('reacties', 'id', g.id, { leidt_tot: s.value }), e);
    extra = el('label', { className: 'smal' }, 'Leidde tot', s);
  }
  return el('li', { className: g.wat }, el('div', {}, el('b', {}, kop), g.stand === 'vervallen' && el('span', { className: 'stand' }, 'Vervallen'), el('small', {}, [datum(g.wanneer, true), g.wie, g.variant, g.opnieuw_op && `opnieuw vanaf ${datum(g.opnieuw_op)}`].filter(Boolean).join(', '))),
    g.onderwerp && el('p', {}, el('b', {}, g.onderwerp)), g.tekst && el('p', { className: 'bericht' }, g.tekst), extra);
}

function teken() {
  const { lead: l, geschiedenis, omgeving } = nu, mag = magHet(l), f = nu.formulier;
  const rij = (naam, waarde, link) => {
    if (!waarde) return null;
    const adres = link ? veiligeLink(waarde) : null, tekst = String(waarde).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    return el('div', { className: 'gegeven' }, el('dt', {}, naam), el('dd', {}, adres ? el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer nofollow' }, tekst) : tekst), kopieerKnop(waarde));
  };
  const vast = l.telefoon && l.telefoon.replace(/\D/g, '').slice(-9) !== (l.app_nummer ?? '').slice(-9) ? l.telefoon : null;
  const open = (geschiedenis ?? []).filter((g) => g.wat === 'bericht' && ['concept', 'goedgekeurd'].includes(g.stand)), verder = (geschiedenis ?? []).filter((g) => !open.includes(g));
  const anderen = omgeving.team().filter((p) => p.id !== l.door && !p.gezamenlijk);
  const kanMaken = geschiedenis && !f && l.stand !== 'afgemeld' && !open.length;
  vul($('detail'),
    el('div', { className: 'detailkop' }, el('div', {}, el('h2', { id: 'detail-naam', tabIndex: -1 }, l.naam || 'Naam onbekend'), el('p', {}, [BEDRIJFSOORT[l.soort] ?? 'Soort onbekend', l.plaats, l.regio].filter(Boolean).join(', '))), knop('Sluiten', () => $('detail').close(), 'stil')),
    el('div', { className: 'standregel' }, el('span', { className: `stand ${l.stand}` }, STANDEN[l.stand]), l.stand !== 'afgemeld' && el('span', {}, l.wie ? `${l.wie} is met dit bedrijf bezig` : 'Nog bij niemand'),
      l.door && l.stand !== 'afgemeld' && anderen.map((p) => knop(`Overdragen aan ${p.naam}`, (e) => doe(() => wijzig('lead_benadering', 'lead_id', l.id, { door: p.id }), e), 'stil'))),
    el('p', { className: 'fout', id: 'dossierfout', role: 'alert' }, nu.fout),
    l.via_dubbel && el('p', { className: 'uitleg' }, 'Dit bedrijf staat dubbel in de lijst. Bij de andere vermelding is er al contact.'),
    l.stand === 'afgemeld' ? el('p', { className: 'uitleg stop' }, el('strong', {}, 'Afgemeld. '), 'Dit bedrijf krijgt geen bericht meer.') : el('p', { className: `uitleg ${mag.kleur}` }, el('strong', {}, `${mag.kort}. `), mag.uitleg),
    opgeheven(l) && el('p', { className: 'uitleg stop' }, el('strong', {}, 'Volgens de KvK opgeheven. '), 'Kijk eerst of het bedrijf nog bestaat of onder een nieuwe inschrijving verder is.'),
    !f && l.stand !== 'afgemeld' && 'oordeel' in l && oordeelKaart(),
    f?.wat === 'bericht' ? berichtFormulier(f) : f ? reactieFormulier(f) : open.map(klaarKaart),
    kanMaken && (magKanalen(l).length ? knop(l.stand === 'gereageerd' ? 'Antwoord maken' : 'Bericht maken', () => formulier({ wat: 'bericht' }), 'knop') : el('p', { className: 'hint' }, 'We kennen nog geen Instagram, LinkedIn, mail of WhatsApp van dit bedrijf.')),
    el('h3', {}, 'Geschiedenis'),
    geschiedenis ? (verder.length ? el('ol', { className: 'tijdlijn' }, verder.map(gebeurtenis)) : el('p', { className: 'hint' }, 'Nog geen contact geweest.')) : el('p', { className: 'hint' }, nu.fout ? '' : 'Ophalen'),
    el('h3', {}, 'Gegevens'),
    el('dl', {}, rij(l.app_op_site ? 'WhatsApp, staat op de site' : 'Mobiel nummer', l.app_nummer), rij('Telefoon', vast), rij('Mail', l.mail), rij('Tweede mail', l.mail_2), rij('Instagram', l.instagram, true), rij('LinkedIn', l.linkedin, true), rij('Facebook', l.facebook, true), rij('Website', l.website, true)),
    el('div', { className: 'feiten' }, l.eigenaar && el('p', {}, el('b', {}, 'Eigenaar'), `: ${l.eigenaar}`), el('p', {}, el('b', {}, 'Rechtsvorm'), `: ${l.rechtsvorm}`),
      l.google_score && el('p', {}, el('b', {}, 'Google'), `: ${l.google_score}${l.reviews ? `, ${l.reviews} beoordelingen` : ''}`), l.fase && el('p', {}, el('b', {}, 'Fase uit het belsysteem'), `: ${uitkomstNaam(l.fase)}`)),
    geschiedenis && !f && l.stand !== 'afgemeld' && knop('Afmelding vastleggen', () => formulier({ wat: 'afmelding' }), 'stil links'));
}
