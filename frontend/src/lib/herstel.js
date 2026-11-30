/**
 * ═══ HERSTEL — opgeslagen werk met dubbele plangroep-id's rechtzetten ═════════
 *
 * Wat doet dit onderdeel
 *   Een eerdere versie gaf bij het opnieuw inlezen van Invoerlijst 2 plangroepen met dezelfde naam
 *   (bv. zes keer "Knie" met verschillende urgenties) hetzelfde id. Daardoor sleepte je ze als één
 *   geheel en telde elke variant dezelfde afspraken mee. Dit onderdeel geeft elke plangroep weer een
 *   eigen id en verdeelt de afspraken die al stonden over de varianten.
 *
 * Plaats in de tool
 *   Aangeroepen vanuit hooks/useHistorie.js (migreer), dus bij elk inladen van werk: uit deze
 *   browser, van de server (verder waar je was, projecten) en uit een eerdere export.
 *
 * Invoer
 *   Een state.
 * Uitvoer
 *   Dezelfde state als er niets dubbel is; anders een nieuwe state met unieke id's.
 *
 * Hoe het werkt
 *   1. Zoek id's die bij meer dan één plangroep horen.
 *   2. De variant met het hoogste aantal per week houdt het oude id; de andere krijgen een nieuw id.
 *   3. De afspraken met het oude id worden in roosterorde verdeeld: eerst de variant met het hoogste
 *      aantal tot die vol is, dan de volgende. Wat overblijft, blijft bij de variant met het oude id.
 *
 * Waar kan het misgaan en hoe zie je dat
 *   - Een afspraak staat na het herstel bij een andere variant dan bedoeld: sleep hem in stap 3.3
 *     naar de juiste plangroep, of maak het raster opnieuw met "Voorstelraster door AI".
 */
import { uid } from './util.js'

/**
 * Geeft plangroepen met hetzelfde id elk een eigen id en verdeelt hun afspraken.
 * @param {object} st de state
 * @returns {object} de state, ongewijzigd als er niets dubbel was
 */
export function herstelPlangroepIds(st) {
  const pgs = Array.isArray(st?.plangroepen) ? st.plangroepen : null
  if (!pgs) return st
  const perId = new Map()
  pgs.forEach((p, i) => perId.set(p.id, [...(perId.get(p.id) || []), i]))
  const dubbel = [...perId.values()].filter((lijst) => lijst.length > 1)
  if (!dubbel.length) return st

  const plangroepen = pgs.map((p) => ({ ...p }))
  /** Per oud id: de varianten, met het hoogste aantal eerst, en wat ze nog kunnen hebben. */
  const verdeling = new Map()
  dubbel.forEach((lijst) => {
    const oudId = plangroepen[lijst[0]].id
    const volgorde = [...lijst].sort((a, b) => (plangroepen[b].aantal || 0) - (plangroepen[a].aantal || 0) || a - b)
    const varianten = volgorde.map((i, n) => {
      if (n > 0) plangroepen[i].id = uid('pg')
      return { id: plangroepen[i].id, ruimte: Math.max(0, Math.round(plangroepen[i].aantal || 0)) }
    })
    verdeling.set(oudId, varianten)
  })

  const sessieVolgorde = (st.rooster?.sessies || []).map((s) => s.id)
  const sids = [...new Set([...sessieVolgorde, ...Object.keys(st.plan || {})])].filter((sid) => st.plan?.[sid])
  const plan = { ...(st.plan || {}) }
  sids.forEach((sid) => {
    const e = plan[sid]
    if (!Array.isArray(e.appts) || !e.appts.some((a) => verdeling.has(a.pgId))) return
    plan[sid] = {
      ...e,
      appts: e.appts.map((a) => {
        const varianten = verdeling.get(a.pgId)
        if (!varianten) return a
        const doel = varianten.find((v) => v.ruimte > 0) || varianten[0]
        if (doel.ruimte > 0) doel.ruimte--
        return doel.id === a.pgId ? a : { ...a, pgId: doel.id }
      }),
    }
  })
  return { ...st, plangroepen, plan }
}
