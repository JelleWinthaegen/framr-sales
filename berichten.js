// De regels rond berichten voor het scherm, los van het scherm zodat ze te testen zijn. De echte regels (wie mag
// wat, afmelding, dubbel benaderen) bewaakt de database; hier staat alleen wat we laten zien.
export const STANDEN = { niets: 'Nog niets', concept: 'Concept', goedgekeurd: 'Goedgekeurd', verstuurd: 'Verstuurd', gereageerd: 'Gereageerd', afgemeld: 'Afgemeld' };
export const REACTIES = { interesse: 'Interesse', vraag: 'Vraag', later: 'Later', geen_interesse: 'Geen interesse', afmelding: 'Afmelding', automatisch: 'Automatisch antwoord' };
export const UITKOMSTEN = { niets: 'Nog niets', gesprek: 'Gesprek', demo: 'Demo', account: 'Account' };
export const GRONDSLAGEN = { onbekend: 'Nog uitzoeken', toestemming: 'Heeft toestemming gegeven', klant: 'Is al klant', rechtspersoon: 'Is een bv of andere rechtspersoon' };
export const SOORTEN = { eerste: 'Eerste bericht', opvolging: 'Opvolging', antwoord: 'Antwoord' };
export const KANAAL = {
  instagram: { naam: 'Instagram', veld: 'instagram', open: 'Open Instagram' },
  linkedin: { naam: 'LinkedIn', veld: 'linkedin', open: 'Open LinkedIn' },
  email: { naam: 'Mail', veld: 'mail', open: 'Open in je mail' },
  whatsapp: { naam: 'WhatsApp', veld: 'app_nummer', open: 'Open WhatsApp' },
};
export const kanaalNaam = (k) => KANAAL[k]?.naam ?? { phone: 'Telefoon', call: 'Gebeld' }[k] ?? k ?? '';

// Wat er bij het bellen van november 2026 uit kwam, in gewone taal.
export const uitkomstNaam = (u) => String(u ?? '').replaceAll('_', ' ');
const WARM = ['goede_interesse', 'mogelijk_interesse', 'eerst_informatie', 'geen_tijd'];
// Bedrijven die aan de telefoon openstonden en sindsdien niets hoorden. Een dubbele vermelding telt een keer.
export const warmeLeads = (standen) => standen.filter((s) => s.stand === 'niets' && WARM.includes(s.eerder) && !s.via_dubbel)
  .sort((a, b) => WARM.indexOf(a.eerder) - WARM.indexOf(b.eerder) || String(b.eerder_op).localeCompare(String(a.eerder_op)));

export const magKanalen = (l) => Object.keys(KANAAL).filter((k) => l[KANAAL[k].veld] && !(l.geen_contact_via ?? []).includes(k));

// Waar je heen gaat om het zelf te versturen. Dit opent alleen; op versturen drukken doet een mens.
export function adresVoor(kanaal, lead, bericht = {}) {
  const w = lead[KANAAL[kanaal].veld];
  if (!w) return null;
  if (kanaal === 'email') return `mailto:${encodeURIComponent(w).replace('%40', '@')}?subject=${encodeURIComponent(bericht.onderwerp ?? '')}&body=${encodeURIComponent(bericht.tekst ?? '')}`;
  if (kanaal === 'whatsapp') return `https://wa.me/${w.replace(/\D/g, '')}`;
  return /^https?:\/\//i.test(w) ? w : null;
}

export function volgendeSoort(geschiedenis, kanaal) {
  if (geschiedenis.some((g) => g.wat === 'reactie' && g.soort !== 'automatisch')) return 'antwoord';
  return geschiedenis.some((g) => g.wat === 'bericht' && g.stand === 'verstuurd' && g.soort === 'eerste' && g.kanaal === kanaal) ? 'opvolging' : 'eerste';
}
// Een vaste tekst heeft plekken als [naam]. Die moeten weg zijn voordat iemand hem goedkeurt.
export const nogInvullen = (tekst) => String(tekst ?? '').match(/\[[^\]\n]{1,40}\]/)?.[0] ?? null;

// Een vaste tekst voor mail begint met een regel "Onderwerp: ...". Die hoort in het vak Onderwerp, niet in de tekst.
export function splitsTekst(sjabloon) {
  const m = /^Onderwerp:[ \t]*(.+)\r?\n\s*/.exec(String(sjabloon ?? ''));
  return m ? { onderwerp: m[1].trim(), tekst: sjabloon.slice(m[0].length) } : { onderwerp: null, tekst: String(sjabloon ?? '') };
}

export const datum = (d, jaar = false) => (d ? new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', ...(jaar && { year: 'numeric' }), timeZone: 'Europe/Amsterdam' }) : '');
export const dagVan = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
export function maandagVan(d) {
  const dag = new Date(`${dagVan(d)}T12:00:00Z`);
  dag.setUTCDate(dag.getUTCDate() - ((dag.getUTCDay() + 6) % 7));
  return dag.toISOString().slice(0, 10);
}

// De werklijst: wie wacht op antwoord, wat moet nagekeken worden, wat kan de deur uit. Je eigen werk staat vooraan.
export function vandaag({ berichten = [], reacties = [], ik = null, nu = new Date() }) {
  const eerst = (veld) => (a, b) => Number(b[veld] === ik) - Number(a[veld] === ik) || String(a.updated_at ?? a.ontvangen_op).localeCompare(String(b.updated_at ?? b.ontvangen_op));
  const antwoordNa = (r) => berichten.some((b) => b.lead_id === r.lead_id && b.soort === 'antwoord' && b.status === 'verstuurd' && b.verstuurd_op > r.ontvangen_op);
  const nieuwste = new Map();
  for (const r of reacties) if (r.soort !== 'automatisch' && (!nieuwste.has(r.lead_id) || nieuwste.get(r.lead_id).ontvangen_op < r.ontvangen_op)) nieuwste.set(r.lead_id, r);
  const open = [...nieuwste.values()].filter((r) => r.leidt_tot === 'niets' && !antwoordNa(r));
  return {
    wachten: open.filter((r) => ['interesse', 'vraag'].includes(r.soort)).sort(eerst('vastgelegd_door')),
    opnieuw: open.filter((r) => r.soort === 'later' && r.opnieuw_op && r.opnieuw_op <= dagVan(nu)).sort(eerst('vastgelegd_door')),
    nakijken: berichten.filter((b) => b.status === 'concept').sort(eerst('gemaakt_door')),
    versturen: berichten.filter((b) => b.status === 'goedgekeurd').sort(eerst('gemaakt_door')),
  };
}
export function perPersoon(team, berichten, reacties, nu = new Date()) {
  const maandag = maandagVan(nu), dezeWeek = (d) => d && dagVan(d) >= maandag;
  return team.map((p) => ({ ...p, verstuurd: berichten.filter((b) => b.verstuurd_door === p.id && dezeWeek(b.verstuurd_op)).length,
    reacties: reacties.filter((r) => r.vastgelegd_door === p.id && r.soort !== 'automatisch' && dezeWeek(r.ontvangen_op)).length,
    open: berichten.filter((b) => b.gemaakt_door === p.id && ['concept', 'goedgekeurd'].includes(b.status)).length }));
}

// Weekcijfers samentellen. Een percentage reken je opnieuw uit de sommen; percentages middelen klopt niet.
const VELDEN = ['verstuurd', 'reacties', 'positief', 'gesprekken', 'demos', 'accounts', 'afmeldingen'];
export const procent = (r) => (r.verstuurd ? Math.round((1000 * r.reacties) / r.verstuurd) / 10 : 0);
function groepeer(rijen, sleutel) {
  const uit = new Map();
  for (const r of rijen) {
    const s = sleutel(r), g = uit.get(s) ?? { sleutel: s, kanaal: r.kanaal, variant: r.variant, week: r.week, ...Object.fromEntries(VELDEN.map((v) => [v, 0])) };
    for (const v of VELDEN) g[v] += r[v] ?? 0;
    uit.set(s, g);
  }
  return [...uit.values()];
}
export function cijfers(rijen, { weken = 0, nu = new Date() } = {}) {
  const grens = weken ? new Date(Date.parse(`${maandagVan(nu)}T12:00:00Z`) - (weken - 1) * 7 * 864e5).toISOString().slice(0, 10) : '';
  const deel = rijen.filter((r) => r.week >= grens), meest = (a, b) => b.verstuurd - a.verstuurd;
  return { totaal: groepeer(deel, () => 'totaal')[0] ?? { ...Object.fromEntries(VELDEN.map((v) => [v, 0])) },
    week: groepeer(deel, (r) => r.week).sort((a, b) => b.week.localeCompare(a.week)), kanaal: groepeer(deel, (r) => r.kanaal).sort(meest),
    tekst: groepeer(deel, (r) => `${r.kanaal}|${r.variant}`).sort(meest) };
}
