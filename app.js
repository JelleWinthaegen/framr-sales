import { KANALEN, MEERVOUD, ORDES, PAST, SNEL, SOORTEN, aantalFilters, doorzoek, magHet, metStand, naarAdres, opgeheven, pastBij, sorteer, uitAdres, zelfde } from './leads.js';
import { STANDEN, SOORTEN as BERICHTSOORT, REACTIES, cijfers, datum, kanaalNaam, perPersoon, procent, uitkomstNaam, vandaag, warmeLeads } from './berichten.js';
import { haal, haalAlles, haalLeads, haalLeadsOpId, ingelogd, inloggen, nieuwWachtwoord, uitloggen } from './verbinding.js';
import { openDossier } from './dossier.js';
import { maakFilters } from './filters.js';
import { $, el, getal, knop, vulKeuze } from './scherm.js';

const BLOK = 100, SCHERMEN = ['vandaag', 'leads', 'cijfers'];
const leeg = () => ({ leads: [], los: new Map(), standen: [], berichten: [], reacties: [], gebeld: [], team: [], teksten: [], regels: null, cijfers: null, op: 0 });
let g = leeg(), getoond = BLOK, ronde = 0;
// Wat er gekozen is: per filter een rijtje keuzes, plus de zoektekst en de volgorde.
let keuze = { zoek: '' }, orde = 'past';
const adres = () => location.hash.slice(1).split('?');
const scherm = () => (SCHERMEN.includes(adres()[0]) ? adres()[0] : 'vandaag');
const ik = () => g.team.find((p) => p.ik)?.id ?? null;
const naamVan = (id) => g.team.find((p) => p.id === id)?.naam ?? '';
const vind = (id) => g.leads.find((l) => l.id === id) ?? g.los.get(id);

// Wat het venster van een bedrijf van de rest nodig heeft.
// volgende: het bedrijf dat in de lijst onder dit bedrijf staat, om achter elkaar door te beoordelen.
let rij = [];
const omgeving = { team: () => g.team, teksten: () => g.teksten, startsein: () => Boolean(g.regels?.startsein_op), ververs: async (id) => { await haalWerk(); teken(); return vind(id); },
  // Na een oordeel verandert alleen dit ene bedrijf, dus halen we ook alleen dat op.
  ververs1: async (id) => {
    const [nieuw] = metStand(await haalLeadsOpId([id]), g.standen), i = g.leads.findIndex((l) => l.id === id);
    if (nieuw && i >= 0) g.leads[i] = nieuw; else if (nieuw) g.los.set(id, nieuw);
    teken(); return vind(id);
  } };
const vanuitLijst = { ...omgeving, volgende: (id) => { const i = rij.findIndex((l) => l.id === id); return i < 0 ? null : rij[i + 1] ?? null; } };

function toon(aan) {
  $('inlog').hidden = aan; $('werk').hidden = !aan; $('balk').hidden = !aan;
  for (const s of SCHERMEN) { $(`scherm-${s}`).hidden = !aan || s !== scherm(); const tab = document.querySelector(`.menu a[data-scherm="${s}"]`); if (s === scherm()) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current'); }
}

// Alles behalve de leads zelf: de standen, de berichten en de reacties. Dit verandert als jullie werken.
async function haalWerk() {
  const [standen, berichten, reacties, team, regels, teksten, gebeld] = await Promise.all([haalAlles('lead_stand', 'select=*', 'lead_id'),
    haalAlles('berichten', 'select=id,lead_id,kanaal,soort,status,tekst,gemaakt_door,verstuurd_door,verstuurd_op,updated_at&status=neq.vervallen'),
    haalAlles('reacties', 'select=id,lead_id,bericht_id,kanaal,soort,tekst,leidt_tot,ontvangen_op,opnieuw_op,vastgelegd_door'),
    haal('team?select=*&order=naam'), haal('sales_regels?select=startsein_op,zoekbudget_usd'), haal('bericht_varianten?select=id,kanaal,naam,sjabloon,actief&order=naam'),
    haalAlles('lead_geschiedenis', 'select=id,lead_id,wanneer,tekst,wie&wat=eq.eerder')]);
  // Een bericht kan ook bij een ander soort bedrijf horen dan nu in de lijst staat.
  const nodig = [...new Set([...berichten, ...reacties, ...warmeLeads(standen)].map((x) => x.lead_id))].filter((id) => !g.leads.some((l) => l.id === id));
  const los = new Map(metStand(nodig.length ? await haalLeadsOpId(nodig) : [], standen).map((l) => [l.id, l]));
  Object.assign(g, { standen, berichten, reacties, gebeld, team, regels: regels[0] ?? null, teksten, los, leads: metStand(g.leads, standen), cijfers: null, op: Date.now() });
}

function teken() {
  const w = vandaag({ berichten: g.berichten, reacties: g.reacties, ik: ik() }), aantal = w.wachten.length + w.opnieuw.length + w.nakijken.length + w.versturen.length;
  $('aantal-vandaag').textContent = aantal || '';
  $('melding').hidden = !g.regels || Boolean(g.regels.startsein_op);
  $('melding').textContent = 'We benaderen nog niemand. Concepten maken en nakijken kan al; versturen pas na het startsein van Jelle.';
  toon(true);
  ({ vandaag: () => tekenVandaag(w), leads: tekenLeads, cijfers: tekenCijfers })[scherm()]();
}

function tekenVandaag(w) {
  $('team').replaceChildren(...perPersoon(g.team, g.berichten, g.reacties).map((p) => el('div', { className: 'teller' }, el('span', { className: 'label' }, p.naam + (p.gezamenlijk ? ', via deze site' : p.ik ? ' (jij)' : '')),
    el('strong', {}, String(p.verstuurd), el('small', {}, 'verstuurd deze week')), el('small', {}, `${p.reacties} ${p.reacties === 1 ? 'reactie' : 'reacties'}, ${p.open} ${p.open === 1 ? 'bericht' : 'berichten'} klaar`))));
  const rij = (x, wie, onder) => {
    const l = vind(x.lead_id);
    return el('button', { className: 'taak', onclick: () => l && openDossier(l, omgeving) }, el('span', { className: 'naam' }, el('strong', {}, l?.naam ?? 'Onbekend bedrijf'), el('small', {}, onder)),
      el('span', { className: 'fragment' }, x.tekst ?? ''), el('span', { className: 'bij' }, naamVan(wie)));
  };
  const blok = (kop, uitleg, rijen) => rijen.length > 0 && el('section', {}, el('div', { className: 'blokkop' }, el('h2', {}, kop), el('span', { className: 'maatje' }, String(rijen.length))), el('p', { className: 'hint' }, uitleg), el('div', { className: 'lijst' }, rijen));
  const reactie = (r) => rij(r, r.vastgelegd_door, `${REACTIES[r.soort]} via ${kanaalNaam(r.kanaal)}, ${datum(r.ontvangen_op)}`), bericht = (b) => rij(b, b.gemaakt_door, `${BERICHTSOORT[b.soort]} via ${kanaalNaam(b.kanaal)}`);
  // Bij wie aan de telefoon openstond, staat het laatste gespreksverslag erbij.
  const verslag = (s) => g.gebeld.filter((x) => (s.samen ?? [s.lead_id]).includes(x.lead_id) && x.tekst).sort((a, b) => b.wanneer.localeCompare(a.wanneer))[0]?.tekst ?? '';
  const warm = blok('Al gesproken', 'Deze bedrijven stonden open aan de telefoon en hebben daarna geen bericht van ons gehad.',
    warmeLeads(g.standen).map((s) => rij({ lead_id: s.lead_id, tekst: verslag(s) }, null, `Gebeld op ${datum(s.eerder_op)}: ${uitkomstNaam(s.eerder)}`)));
  const blokken = [blok('Wacht op antwoord', 'Deze bedrijven reageerden en hebben nog niets teruggehoord.', w.wachten.map(reactie)), blok('Opnieuw contact', 'Ze vroegen om later terug te komen. Dat is nu.', w.opnieuw.map(reactie)),
    blok('Nakijken', 'Concepten die nog een akkoord nodig hebben.', w.nakijken.map(bericht)), blok('Versturen', 'Goedgekeurd. Je verstuurt ze zelf en zet ze daarna op verstuurd.', w.versturen.map(bericht))].filter(Boolean);
  if (!blokken.length) blokken.push(el('div', { className: 'lijst' }, el('p', { className: 'leeg' }, 'Er staat niets te wachten. Kies bij Leads een bedrijf en maak een bericht.')));
  $('werklijst').replaceChildren(...blokken, ...(warm ? [warm] : []));
}

// Een ander filter: van voren af aan tonen, en het adres mee laten lopen zodat verversen en de terugknop kloppen.
function kies(nieuw) {
  keuze = { zoek: keuze.zoek, ...nieuw }; getoond = BLOK;
  history.replaceState(null, '', `#leads${naarAdres(keuze, orde, $('soort').value)}`);
  tekenLeads();
}
const filters = maakFilters($('filters'), (id, waarden) => kies({ ...keuze, [id]: waarden }));

function tekenLeads() {
  document.querySelector('.menu a[data-scherm="leads"]').href = `#leads${naarAdres(keuze, orde, $('soort').value)}`;
  const { gevonden, telling } = doorzoek(g.leads, keuze), lijst = rij = sorteer(gevonden, orde);
  filters.bij(keuze, telling);
  vulKnoppen($('tegels'), KANALEN.map((k) => ({ aan: keuze.kanaal?.includes(k.id), klasse: 'teller', doe: () => kies({ ...keuze, kanaal: keuze.kanaal?.includes(k.id) ? keuze.kanaal.filter((x) => x !== k.id) : [...(keuze.kanaal ?? []), k.id] }),
    inhoud: [el('span', { className: 'label' }, k.naam), el('strong', {}, getal(telling.kanaal[k.id] ?? 0))] })));
  vulKnoppen($('snel'), SNEL.map((s) => ({ aan: zelfde(keuze, s.keuze), klasse: 'keuze', doe: () => kies(s.keuze), inhoud: [s.naam] })));
  $('lijstkop').textContent = MEERVOUD[$('soort').value] ?? 'Alle soorten';
  $('aantal').textContent = getal(lijst.length); $('wis').hidden = !aantalFilters(keuze) && !keuze.zoek;
  $('onderkop').textContent = ''; $('tabelkop').hidden = !lijst.length;
  $('lijst').replaceChildren(...(lijst.length ? lijst.slice(0, getoond).map(regel) : [el('p', { className: 'leeg' }, 'Geen bedrijven gevonden. Haal een filter weg of zoek op iets anders.')]));
  $('meer').hidden = lijst.length <= getoond; $('meer').textContent = `Toon er nog ${getal(Math.min(BLOK, lijst.length - getoond))}`;
}
// Een rij keuzeknoppen opnieuw tekenen zonder dat het toetsenbord zijn plek verliest.
function vulKnoppen(plek, knoppen) {
  const was = [...plek.children].indexOf(document.activeElement);
  plek.replaceChildren(...knoppen.map((k) => { const e = el('button', { type: 'button', className: k.klasse, onclick: k.doe }, k.inhoud); e.setAttribute('aria-pressed', String(Boolean(k.aan))); return e; }));
  if (was >= 0) plek.children[was]?.focus();
}
function regel(l) {
  const past = pastBij(l), onder = l.stand === 'gereageerd' && l.reactie ? REACTIES[l.reactie] : l.kanalen ? l.kanalen.map(kanaalNaam).join(', ') : l.stand === 'niets' ? (l.eerder ? `Gebeld: ${uitkomstNaam(l.eerder)}` : l.eerder_op ? 'Eerder gebeld' : opgeheven(l) ? 'KvK: opgeheven' : magHet(l).kort) : '';
  return el('button', { className: 'regel', onclick: () => openDossier(l, vanuitLijst) },
    el('span', { className: 'naam' }, el('strong', {}, l.naam || 'Naam onbekend'), el('small', {}, [l.plaats, l.regio].filter(Boolean).join(', ') || 'Plaats onbekend')),
    el('span', { className: `past ${past}` }, el('i', {}), PAST[past].naam),
    el('span', { className: 'kanalen' }, KANALEN.filter((k) => l[k.id]).map((k) => k.kort).join(' · ') || (l.telefoon ? 'Alleen vaste telefoon' : 'Geen kanaal bekend')),
    el('span', { className: 'google' }, l.google_score ? el('b', {}, String(l.google_score).replace('.', ',')) : '', l.google_score && l.reviews ? ` (${l.reviews})` : ''),
    el('span', { className: 'standvak' }, el('span', { className: `stand ${l.stand}` }, STANDEN[l.stand]), el('small', {}, [l.wie, onder].filter(Boolean).join(', '))));
}

async function tekenCijfers() {
  const deze = ronde;
  if (!g.cijfers) {
    $('cijferblok').replaceChildren(el('p', { className: 'hint' }, 'Cijfers ophalen'));
    try { const c = await haal('weekcijfers?select=*&order=week.desc&limit=1000'); if (deze !== ronde) return; g.cijfers = c; } catch (f) { return $('cijferblok').replaceChildren(el('p', { className: 'fout' }, f.message)); }
  }
  const c = cijfers(g.cijfers, { weken: Number($('weken').value) }), n = c.totaal;
  if (!n.verstuurd) return $('cijferblok').replaceChildren(el('div', { className: 'lijst' }, el('p', { className: 'leeg' }, 'In deze periode is nog niets verstuurd.')));
  const pct = (r) => `${procent(r).toLocaleString('nl-NL')}%`;
  const groot = (waarde, naam) => el('div', { className: 'teller' }, el('span', { className: 'label' }, naam), el('strong', {}, waarde));
  const kolommen = [['Verstuurd', (r) => getal(r.verstuurd)], ['Reacties', (r) => getal(r.reacties)], ['Percentage', pct], ['Gesprekken', (r) => getal(r.gesprekken)], ['Demo\'s', (r) => getal(r.demos)], ['Accounts', (r) => getal(r.accounts)], ['Afmeldingen', (r) => getal(r.afmeldingen)]];
  const tabel = (kop, eerste, rijen) => el('section', {}, el('div', { className: 'blokkop' }, el('h2', {}, kop)), el('div', { className: 'lijst schuif', tabIndex: 0, role: 'region', 'aria-label': kop }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, eerste[0]), kolommen.map(([k]) => el('th', { scope: 'col' }, k)))),
    el('tbody', {}, rijen.map((r) => el('tr', {}, el('th', { scope: 'row' }, eerste[1](r)), kolommen.map(([k, f]) => el('td', { className: k === 'Percentage' && r.verstuurd < 20 ? 'weinig' : '' }, f(r)))))))));
  $('cijferblok').replaceChildren(el('div', { className: 'tellers zes' }, groot(getal(n.verstuurd), 'Verstuurd'), groot(getal(n.reacties), 'Reacties'), groot(pct(n), 'Reageerde'), groot(getal(n.gesprekken), 'Gesprekken'), groot(getal(n.demos), 'Demo\'s'), groot(getal(n.accounts), 'Accounts')),
    el('p', { className: 'hint' }, 'Een reactie telt bij de week waarin het bericht verstuurd is. Een grijs percentage gaat over minder dan 20 berichten en zegt nog weinig.'),
    tabel('Per week', ['Week van', (r) => datum(r.week, true)], c.week), tabel('Per kanaal', ['Kanaal', (r) => kanaalNaam(r.kanaal)], c.kanaal),
    tabel('Per tekst', ['Tekst', (r) => `${r.variant === 'zonder variant' ? 'Eigen tekst' : r.variant} (${kanaalNaam(r.kanaal)})`], c.tekst));
}

async function laad() {
  const deze = ++ronde;
  g = { ...leeg(), team: g.team, regels: g.regels }; toon(true); $('wie').textContent = ingelogd()?.mail ?? '';
  $('onderkop').textContent = 'Leads ophalen'; for (const id of ['lijst', 'tegels', 'werklijst', 'team', 'cijferblok']) $(id).replaceChildren();
  $('meer').hidden = true; $('tabelkop').hidden = true; $('aantal').textContent = ''; $('werklijst').append(el('p', { className: 'hint' }, 'Ophalen'));
  const bericht = (kop, tekst, extra) => { $('onderkop').textContent = kop; $('cijferblok').replaceChildren(); for (const id of ['lijst', 'werklijst']) $(id).replaceChildren(el('p', { className: 'leeg' }, tekst), ...(extra ? [extra()] : [])); };
  try {
    const nieuw = await haalLeads($('soort').value);
    if (deze !== ronde) return;
    g.leads = nieuw;
    if (!nieuw.length && $('soort').value === 'vloerenlegger') return bericht('Geen toegang', 'Je bent ingelogd, maar je account is nog niet aan het team gekoppeld. Vraag Jelle om dat te doen.');
    await haalWerk();
    if (deze !== ronde) return;
  } catch (f) {
    if (deze !== ronde) return;
    if (!ingelogd()) return toon(false);
    return bericht('Ophalen is niet gelukt', f.status ? f.message : 'Controleer je internetverbinding.', () => knop('Opnieuw proberen', laad));
  }
  const regios = [...new Set(g.leads.map((l) => l.regio).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  filters.bouw({ regio: [...regios.map((r) => [r, r]), ['onbekend', 'Nog onbekend']], wie: [...g.team.map((p) => [p.id, p.naam]), ['niemand', 'Nog bij niemand']] });
  getoond = BLOK; teken();
}

vulKeuze($('soort'), [...Object.entries(SOORTEN), ['', 'Alle soorten bedrijven']], 'vloerenlegger');
vulKeuze($('orde'), Object.entries(ORDES).map(([k, o]) => [k, o.naam]), orde);
vulKeuze($('weken'), [['4', 'Laatste 4 weken'], ['12', 'Laatste 12 weken'], ['0', 'Alles']], '12');

let wacht;
$('zoek').oninput = (e) => { clearTimeout(wacht); wacht = setTimeout(() => { keuze.zoek = e.target.value; getoond = BLOK; tekenLeads(); }, 150); };
$('wis').onclick = () => { $('zoek').value = ''; keuze.zoek = ''; kies({}); $('zoek').focus(); };
$('orde').onchange = (e) => { orde = e.target.value; kies(keuze); };
$('soort').onchange = () => { kies(keuze); laad(); }; $('weken').onchange = tekenCijfers;
// Neemt de filters over uit het adres. Geeft terug of er een ander soort bedrijf opgehaald moet worden.
function leesAdres() {
  if (adres()[0] !== 'leads') return false;
  const a = uitAdres(adres()[1] ?? ''), anders = a.soort !== $('soort').value;
  keuze = { zoek: keuze.zoek, ...a.keuze }; orde = a.orde; $('orde').value = orde; $('soort').value = a.soort; getoond = BLOK;
  return anders;
}
leesAdres();
$('meer').onclick = () => { getoond += BLOK; tekenLeads(); };
$('detail').onclick = (e) => { if (e.target === $('detail') && !$('detail').querySelector('form')) $('detail').close(); };
addEventListener('hashchange', () => { const opnieuw = leesAdres(); if (ingelogd() && opnieuw) laad(); else if (ingelogd() && g.op) { teken(); scrollTo(0, 0); } else if (ingelogd()) toon(true); });
// De ander werkt in dezelfde lijst: kom je terug op dit scherm, dan halen we de laatste stand op.
addEventListener('focus', async () => { if (ingelogd() && g.op && Date.now() - g.op > 60_000 && !$('detail').open) { const deze = ronde; try { await haalWerk(); if (deze === ronde) teken(); } catch { /* De volgende keer weer. */ } } });

$('inlogform').onsubmit = async (e) => {
  e.preventDefault(); $('inlogfout').textContent = ''; $('knop-in').disabled = true;
  try { await inloggen($('mail').value.trim(), $('wachtwoord').value); $('wachtwoord').value = ''; await laad(); } catch (f) {
    $('inlogfout').textContent = f.status === 429 ? 'Te vaak geprobeerd. Wacht een paar minuten.' : f.status ? 'Dit e-mailadres of wachtwoord klopt niet.' : 'Geen verbinding. Probeer het zo opnieuw.';
  } finally { $('knop-in').disabled = false; }
};
$('knop-uit').onclick = async () => { ronde++; g = leeg(); if ($('detail').open) $('detail').close(); for (const id of ['lijst', 'werklijst', 'team', 'cijferblok', 'detail']) $(id).replaceChildren(); toon(false); await uitloggen(); };
$('knop-wachtwoord').onclick = () => { $('wisselform').reset(); $('wisselfout').textContent = ''; $('wissel').showModal(); };
$('wissel-dicht').onclick = () => $('wissel').close();
$('wisselform').onsubmit = async (e) => {
  e.preventDefault(); $('wisselfout').textContent = '';
  try { await nieuwWachtwoord($('nieuw').value); $('wissel').close(); $('wisselform').reset(); } catch (f) {
    $('wisselfout').textContent = f.message === 'same_password' ? 'Kies een ander wachtwoord dan je huidige.' : f.message === 'weak_password' ? 'Dit wachtwoord is te makkelijk. Maak het langer.' : 'Wijzigen is niet gelukt. Log opnieuw in en probeer het nog eens.';
  }
};

if (ingelogd()) laad(); else toon(false);
