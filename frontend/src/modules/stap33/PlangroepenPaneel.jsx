/**
 * ═══ PLANGROEPENPANEEL — ingepland / te plannen, met zoeken en filters ═══════
 *
 * Wat doet dit onderdeel
 *   Het paneel rechts in stap 3.3: per plangroep hoeveel er staan van hoeveel er gevraagd zijn,
 *   met het urgentielabel in de kleur van stap 3.1 (rood, geel, blauw). Je kunt zoeken, één
 *   plangroepnaam kiezen, filteren op aantal plekken en op urgentie. Elke regel is één plangroep:
 *   slepen of aanklikken raakt alleen die plangroep, ook als er meer met dezelfde naam zijn.
 *
 * Plaats in de tool
 *   In modules/stap33/Stap33.jsx, in de rechterkolom. Filterregels: modules/stap33/filter.js.
 *
 * Leest uit de context
 *   — (alles via props)
 * Schrijft naar de context
 *   — (via dragPg en setSelPg)
 *
 * Invoer
 *   props: state, bal (engine balans), restTotaal, colorOf, selPg, setSelPg, drag, dragPg.
 * Uitvoer
 *   <div class="card"> met zoekveld, filters en de lijst.
 *
 * Hoe het werkt
 *   1. Standaard verborgen: plangroepen met 0 plekken waar ook niets van staat ("Met plekken").
 *   2. Onder de filters staat hoeveel er zichtbaar zijn, en een knop om de filters te wissen.
 *   3. Slepen naar een sessie voegt één afspraak toe van precies deze plangroep (Stap33 dragPg).
 *
 * Waar kan het misgaan en hoe zie je dat
 *   - "Geen plangroepen bij deze filters": wis de filters of kies "Alle, ook 0".
 */
import React, { useState } from 'react'
import { Chip, Bar, Icon, Input } from '../../ui/index.js'
import * as E from '../../engine/index.js'
import { BEGIN_FILTER, PLEK_KEUZES, filterBalans, plangroepNamen, urgentieKeuzes, urgentieTone } from './filter.js'

/**
 * Het paneel met plangroepen, zoeken en filters.
 * @param {object} props
 * @returns {JSX.Element}
 */
export default function PlangroepenPaneel({ state, bal, restTotaal, colorOf, selPg, setSelPg, drag, dragPg }) {
  const [f, setF] = useState(BEGIN_FILTER)
  const zet = (patch) => setF((o) => ({ ...o, ...patch }))
  const zichtbaar = filterBalans(bal, f)
  const namen = plangroepNamen(bal)
  const urgenties = urgentieKeuzes(bal)
  const gefilterd = f.zoek || f.naam || f.urgenties.length || f.plekken !== BEGIN_FILTER.plekken
  const toggleUrg = (key) =>
    zet({ urgenties: f.urgenties.includes(key) ? f.urgenties.filter((k) => k !== key) : [...f.urgenties, key] })
  const kamersVan = (pg) =>
    (pg.kamerIds || [])
      .map((id) => E.kamerById(state, id)?.naam)
      .filter(Boolean)
      .join(', ')

  return (
    <div className="card pad" style={{ padding: 14 }}>
      <div className="row between" style={{ marginBottom: 8 }}>
        <h3 style={{ fontSize: 14 }}>Plangroepen · ingepland / te plannen</h3>
        {restTotaal > 0 ? (
          <Chip tone="warn" size="sm">
            {restTotaal} te plannen
          </Chip>
        ) : (
          <Chip tone="ok" size="sm">
            balans ✓
          </Chip>
        )}
      </div>
      <div className="pgfilter">
        <div className="zoek">
          <Icon name="search" size={14} />
          <Input
            className="sm"
            placeholder="Zoek plangroep, urgentie, aanvrager…"
            value={f.zoek}
            onChange={(e) => zet({ zoek: e.target.value })}
            aria-label="Zoek plangroep"
            data-pgzoek
          />
        </div>
        <div className="keuzes">
          <label>
            <span>Plangroep</span>
            <select className="input sm" value={f.naam} onChange={(e) => zet({ naam: e.target.value })} data-pgnaam>
              <option value="">Alle plangroepen</option>
              {namen.map((n) => (
                <option key={n.naam} value={n.naam}>
                  {n.naam}
                  {n.n > 1 ? ` (${n.n}×)` : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Aantal plekken</span>
            <select
              className="input sm"
              value={f.plekken}
              onChange={(e) => zet({ plekken: e.target.value })}
              data-pgplekken
            >
              {PLEK_KEUZES.map((k) => (
                <option key={k.v} value={k.v}>
                  {k.l}
                </option>
              ))}
            </select>
          </label>
        </div>
        {urgenties.length > 0 && (
          <div className="urg" role="group" aria-label="Urgentie">
            <span>Urgentie</span>
            {urgenties.map((u) => {
              const aan = f.urgenties.includes(u.key)
              return (
                <button
                  type="button"
                  key={u.key || 'geen'}
                  className={`chip sm ${u.tone} ${f.urgenties.length && !aan ? 'uit' : ''} ${aan ? 'aan' : ''}`}
                  aria-pressed={aan}
                  onClick={() => toggleUrg(u.key)}
                  title={aan ? 'Klik om dit filter uit te zetten' : `Alleen ${u.label} tonen (meer kiezen kan)`}
                  data-pgurg={u.key}
                >
                  {u.label} <span className="mono">{u.n}</span>
                </button>
              )
            })}
          </div>
        )}
        <div className="telling tiny muted">
          {zichtbaar.length} van {bal.length} zichtbaar
          {f.plekken === 'met' && bal.length > zichtbaar.length && !f.zoek && !f.naam && !f.urgenties.length
            ? ' · plangroepen met 0 plekken verborgen'
            : ''}
          {gefilterd && (
            <button type="button" className="link" onClick={() => setF(BEGIN_FILTER)} data-pgwis>
              Filters wissen
            </button>
          )}
        </div>
      </div>
      <p className="tiny muted" style={{ marginBottom: 10 }}>
        Sleep een plangroep naar een sessie om een afspraak toe te voegen. Klik om de afspraken van die plangroep te
        markeren.
      </p>
      <div className="balans">
        {zichtbaar.map((b) => {
          const st = b.aantal === 0 ? '' : b.gepland === b.aantal ? 'ok' : b.gepland < b.aantal ? 'under' : 'over'
          const c = colorOf(b.pg.id)
          const kamers = kamersVan(b.pg)
          return (
            <div
              key={b.pg.id}
              className={`balrow ${st} ${selPg === b.pg.id ? 'sel' : ''} ${drag?.payload?.pgId === b.pg.id ? 'dragging' : ''}`}
              style={{ '--tint': c, touchAction: 'none' }}
              onPointerDown={(e) => {
                if (e.button === 0 && !e.target.closest('button,select,input')) dragPg(e, b.pg)
              }}
              onClick={() => setSelPg(selPg === b.pg.id ? null : b.pg.id)}
              title={`${b.pg.naam}${b.pg.urgentie ? ` · ${b.pg.urgentie}` : ''}: ${b.gepland} ingepland van ${b.aantal} · ${b.pg.duur} min · ${kamers || 'alle kamers'}${b.pg.contrast ? ` · ${b.pg.contrast}` : ''}${b.pg.aanvrager ? ` · ${b.pg.aanvrager}` : ''}`}
              data-pgid={b.pg.id}
            >
              <i />
              <div className="truncate">
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <div className="nm truncate">{b.pg.naam}</div>
                  {b.pg.urgentie && (
                    <Chip size="sm" tone={urgentieTone(b.pg.urgentie)} className="urglabel">
                      {b.pg.urgentie}
                    </Chip>
                  )}
                </div>
                <div className="sub truncate">
                  {b.pg.duur} min · {b.pg.planmoment === 'specifiek' ? 'specifiek moment' : 'vrij'}
                  {kamers ? ` · ${kamers}` : ''}
                  {b.pg.contrast ? ` · ${b.pg.contrast}` : ''}
                  {b.pg.aanvrager ? ` · ${b.pg.aanvrager}` : ''}
                </div>
              </div>
              <span className="cnt">
                {b.gepland} / {b.aantal}
              </span>
              <Bar
                value={b.gepland}
                max={b.aantal}
                color={st === 'over' ? 'var(--danger)' : st === 'under' ? 'var(--warn)' : 'var(--ok)'}
                thin
              />
            </div>
          )
        })}
        {!bal.length && <div className="small muted">Nog geen plangroepen (stap 3.1).</div>}
        {bal.length > 0 && !zichtbaar.length && <div className="small muted">Geen plangroepen bij deze filters.</div>}
      </div>
    </div>
  )
}
