// Inloggen en gegevens ophalen bij Supabase, zonder bibliotheek.
import { ADRES, SLEUTEL } from './instellingen.js';

const PLEK = 'framr-sales-sessie';
let sessie = JSON.parse(localStorage.getItem(PLEK) || 'null');
let bezig = null;

const bewaar = (s) => { sessie = s; if (s) localStorage.setItem(PLEK, JSON.stringify(s)); else localStorage.removeItem(PLEK); };
const kop = (bewijs) => ({ apikey: SLEUTEL, 'Content-Type': 'application/json', ...(bewijs ? { Authorization: `Bearer ${bewijs}` } : {}) });

async function vraagSessie(soort, inhoud) {
  const r = await fetch(`${ADRES}/auth/v1/token?grant_type=${soort}`, { method: 'POST', headers: kop(), body: JSON.stringify(inhoud) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const f = new Error(d.error_code || d.msg || 'inloggen mislukt'); f.status = r.status; throw f; }
  bewaar({ toegang: d.access_token, ververs: d.refresh_token, tot: Date.now() + d.expires_in * 1000, mail: d.user?.email ?? sessie?.mail });
}

export const ingelogd = () => sessie;
export const inloggen = (email, password) => vraagSessie('password', { email, password });

async function toegang() {
  if (!sessie) throw new Error('geen sessie');
  if (sessie.tot - Date.now() < 60_000) {
    // Een verversing tegelijk, anders maken gelijktijdige verzoeken elkaars sleutel ongeldig.
    bezig ??= vraagSessie('refresh_token', { refresh_token: sessie.ververs }).finally(() => { bezig = null; });
    try { await bezig; } catch (f) { if (f.status) bewaar(null); throw f; }
  }
  return sessie.toegang;
}

export async function uitloggen() {
  const oud = sessie; bewaar(null);
  if (oud) await fetch(`${ADRES}/auth/v1/logout?scope=local`, { method: 'POST', headers: kop(oud.toegang) }).catch(() => {});
}

export async function nieuwWachtwoord(password) {
  const r = await fetch(`${ADRES}/auth/v1/user`, { method: 'PUT', headers: kop(await toegang()), body: JSON.stringify({ password }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error_code || 'wijzigen mislukt');
}

// Een tekst uit de database is al gewone taal (code P0001). Al het andere wordt een korte, algemene melding.
async function rest(pad, opties = {}) {
  const r = await fetch(`${ADRES}/rest/v1/${pad}`, { ...opties, headers: { ...kop(await toegang()), ...opties.headers } });
  if (r.status === 401) bewaar(null);
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw Object.assign(new Error(d.code === 'P0001' ? d.message : `Dat is niet gelukt (${r.status}). Probeer het nog eens.`), { status: r.status, regel: d.code === 'P0001' });
  }
  return r;
}

const STAP = 1000;
async function bladzijde(tabel, vraag, sleutel, van) {
  const r = await rest(`${tabel}?${vraag}&order=${sleutel}&limit=${STAP}&offset=${van}`, { headers: { Prefer: 'count=exact' } });
  return { rijen: await r.json(), totaal: Number(r.headers.get('content-range')?.split('/')[1] ?? 0) };
}
// Haalt alles op, ook als het meer is dan de database in een keer geeft.
export async function haalAlles(tabel, vraag = 'select=*', sleutel = 'id') {
  const eerste = await bladzijde(tabel, vraag, sleutel, 0);
  const meer = [];
  for (let van = STAP; van < eerste.totaal; van += STAP) meer.push(bladzijde(tabel, vraag, sleutel, van));
  const alles = [eerste, ...await Promise.all(meer)].flatMap((b) => b.rijen);
  if (alles.length !== eerste.totaal) throw new Error('Niet alles is binnengekomen. Probeer het nog eens.');
  return alles;
}
export const haalLeads = (soort) => haalAlles('leads_overzicht', `select=*${soort ? `&soort=eq.${encodeURIComponent(soort)}` : ''}`);
export async function haalLeadsOpId(ids) {
  const uit = [];
  for (let i = 0; i < ids.length; i += 100) uit.push(...await (await rest(`leads_overzicht?select=*&id=in.(${ids.slice(i, i + 100).join(',')})`)).json());
  return uit;
}
export const haal = async (pad) => (await rest(pad)).json();
export const voegToe = (tabel, rij) => rest(tabel, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(rij) });
export async function wijzig(tabel, sleutel, id, velden) {
  const r = await rest(`${tabel}?${sleutel}=eq.${encodeURIComponent(id)}&select=${sleutel}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(velden) });
  if (!(await r.json()).length) throw new Error('Er is niets veranderd. Ververs de pagina en probeer het nog eens.');
}
