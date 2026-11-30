/**
 * ═══ FILTER STAP 3.3 — plangroepen zoeken en filteren in het zijpaneel ═══════
 *
 * Wat doet dit onderdeel
 *   Bepaalt welke plangroepen het paneel "Plangroepen · ingepland / te plannen" toont: zoeken op
 *   naam, kiezen van één plangroepnaam, filteren op aantal plekken en op urgentiecategorie.
 *
 * Plaats in de tool
 *   modules/stap33/PlangroepenPaneel.jsx; getest in tests/test_rekenkern.mjs.
 *
 * Invoer
 *   De balans (engine balans: `[{pg, gepland, aantal, rest}]`) en de filterkeuzes.
 * Uitvoer
 *   De zichtbare regels, per filter de keuzes die er in deze modaliteit toe doen, en de korte
 *   urgentienaam met kleur voor de labels in het raster (urgentieKort, urgentieTone).
 *
 * Hoe het werkt
 *   1. Zoeken kijkt in naam, urgentie, contrast en aanvrager, zonder op hoofdletters of accenten te letten.
 *   2. Aantal plekken: "met" (standaard) laat plangroepen met 0 plekken weg, behalve als er toch
 *      afspraken van staan; "te-plannen" alleen wat nog niet helemaal staat; "alle"; "nul" alleen 0.
 *   3. Urgentie: geen keuze is alles; anders alleen de gekozen categorieën ("" is zonder urgentie).
 *
 * Waar kan het misgaan en hoe zie je dat
 *   - Een plangroep is "weg": hij valt buiten een filter; de regel onder de filters telt wat
 *     verborgen is en heeft een knop "Filters wissen".
 */
import { URGENTIES, urgentieInfo } from '../../lib/data.js'

/** De keuzes voor "Aantal plekken". */
export const PLEK_KEUZES = [
  { v: 'met', l: 'Met plekken' },
  { v: 'te-plannen', l: 'Nog te plannen' },
  { v: 'alle', l: 'Alle, ook 0' },
  { v: 'nul', l: 'Alleen 0 plekken' },
]

/** De beginstand van de filters: alleen plangroepen met plekken. */
export const BEGIN_FILTER = { zoek: '', naam: '', plekken: 'met', urgenties: [] }

/**
 * Tekst zonder hoofdletters en accenten, om te zoeken.
 * @param {any} t
 * @returns {string}
 */
const plat = (t) =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

/**
 * Past de filters toe op de balansregels.
 * @param {{pg: object, gepland: number, aantal: number, rest: number}[]} bal
 * @param {{zoek?: string, naam?: string, plekken?: string, urgenties?: string[]}} f
 * @returns {object[]} de zichtbare regels, in dezelfde volgorde
 */
export function filterBalans(bal, f) {
  const zoek = plat(f.zoek)
  const urg = new Set(f.urgenties || [])
  return bal.filter((b) => {
    const p = b.pg
    if (zoek && ![p.naam, p.urgentie, p.contrast, p.aanvrager].some((t) => plat(t).includes(zoek))) return false
    if (f.naam && plat(p.naam) !== plat(f.naam)) return false
    if (urg.size && !urg.has(p.urgentie || '')) return false
    const plekken = f.plekken || 'met'
    if (plekken === 'met') return b.aantal > 0 || b.gepland > 0
    if (plekken === 'te-plannen') return b.rest > 0
    if (plekken === 'nul') return b.aantal === 0
    return true
  })
}

/**
 * De plangroepnamen in deze modaliteit (uniek, alfabetisch), met hoe vaak ze voorkomen.
 * @param {{pg: object}[]} bal
 * @returns {{naam: string, n: number}[]}
 */
export function plangroepNamen(bal) {
  const m = new Map()
  bal.forEach((b) => {
    const naam = (b.pg.naam || '').trim()
    if (naam) m.set(naam, (m.get(naam) || 0) + 1)
  })
  return [...m.entries()].map(([naam, n]) => ({ naam, n })).sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
}

/**
 * De urgenties die in deze modaliteit voorkomen, in de vaste volgorde (spoed eerst), met kleur.
 * @param {{pg: object}[]} bal
 * @returns {{key: string, label: string, tone: string, n: number}[]}
 */
export function urgentieKeuzes(bal) {
  const tel = new Map()
  bal.forEach((b) => tel.set(b.pg.urgentie || '', (tel.get(b.pg.urgentie || '') || 0) + 1))
  const vast = URGENTIES.filter((u) => tel.has(u.key)).map((u) => ({
    key: u.key,
    label: u.key,
    tone: u.tone,
    n: tel.get(u.key),
  }))
  const anders = [...tel.keys()]
    .filter((k) => k && !urgentieInfo(k))
    .sort()
    .map((k) => ({ key: k, label: k, tone: 'soft', n: tel.get(k) }))
  const geen = tel.has('') ? [{ key: '', label: 'Geen urgentie', tone: '', n: tel.get('') }] : []
  return [...vast, ...anders, ...geen]
}

/**
 * Kleur (Chip-tone) bij een urgentie: rood voor acuut en spoed, geel voor semi-spoed, blauw voor
 * korte termijn, grijs voor regulier en onbekende waarden.
 * @param {string} urgentie
 * @returns {string}
 */
export const urgentieTone = (urgentie) => urgentieInfo(urgentie)?.tone || 'soft'

/** Korte namen voor de urgentie, voor de smalle regels in het raster. */
const KORT = {
  'Acuut/z.s.m.': 'Acuut',
  Spoed: 'Spoed',
  'Semi-spoed': 'Semi-spoed',
  'Korte termijn (1 week)': 'Kort 1 wk',
  'Korte termijn (2 weken)': 'Kort 2 wk',
  Regulier: 'Regulier',
}

/**
 * Korte naam van een urgentie voor in het raster ("Kort 1 wk"); onbekende tekst ingekort tot 12 tekens.
 * @param {string} urgentie
 * @returns {string} lege tekst als er geen urgentie is
 */
export const urgentieKort = (urgentie) => {
  if (!urgentie) return ''
  if (KORT[urgentie]) return KORT[urgentie]
  const t = String(urgentie).trim()
  return t.length > 12 ? t.slice(0, 11) + '…' : t
}
