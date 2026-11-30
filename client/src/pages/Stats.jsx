import { useState } from 'react'
import { Euro, Percent, Timer, Repeat, TrendingUp, FileCheck2, Handshake, Users, Table2, BarChart3 } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import { Card, CardHeader } from '../components/ui/Card.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import BarChart, { SERIES_COLORS } from '../features/stats/BarChart.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { statsService } from '../services/index.js'
import { STAGES, SOURCES, CONTRACT_TYPES } from '../lib/constants.js'
import { money, moneyShort } from '../lib/format.js'

const monthLabel = (m, style = 'short') => new Date(`${m}-01T12:00:00`).toLocaleDateString('fr-FR', { month: style, ...(style === 'long' ? { year: 'numeric' } : {}) }).replace('.', '')
const pct = (n) => (n === null || n === undefined ? '—' : `${String(n).replace('.', ',')} %`)
const days = (n) => (n === null || n === undefined ? '—' : `${String(Math.round(n)).replace('.', ',')} j`)
const compact = (n) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n) + ' €'

function Kpi({ icon: Icon, label, value, sub }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className="size-4 text-slate-400" /> {label}
      </div>
      <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </Card>
  )
}

// Graphique ou tableau (accessibilité : les valeurs exactes restent lisibles sans couleur)
function ChartCard({ title, description, icon, data, series, format, table, integer }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <Card>
      <CardHeader
        icon={icon}
        title={title}
        description={description}
        action={
          <button type="button" onClick={() => setAsTable((t) => !t)} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100" aria-pressed={asTable}>
            {asTable ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />} {asTable ? 'Graphique' : 'Tableau'}
          </button>
        }
      />
      <div className="p-4 sm:p-5">
        {asTable ? (
          <div className="scrollbar-thin max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="py-1.5 font-medium">Mois</th>{series.map((s) => <th key={s.name} className="py-1.5 text-right font-medium">{s.name}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {table.map((r) => <tr key={r.full}><td className="py-1.5 text-slate-700 capitalize">{r.full}</td>{r.values.map((v, k) => <td key={k} className="py-1.5 text-right text-slate-900 tabular-nums">{format(v)}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        ) : (
          <BarChart data={data} series={series} format={format} integer={integer} />
        )}
      </div>
    </Card>
  )
}

// Barre horizontale (entonnoir, sources, contrats)
function HBar({ value, max, color = SERIES_COLORS[0] }) {
  return (
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} />
    </div>
  )
}

export default function Stats() {
  const [months, setMonths] = useState(12)
  const { data, loading, error, reload } = useFetch(() => statsService.get(months), [months])

  const s = data?.summary
  const monthly = (data?.monthly ?? []).map((m) => ({ ...m, label: monthLabel(m.month), full: monthLabel(m.month, 'long') }))
  const maxFunnel = Math.max(1, ...(data?.funnel ?? []).map((f) => f.count))
  const maxSource = Math.max(1, ...(data?.sources ?? []).map((x) => x.contacts))
  const maxMrr = Math.max(1, ...(data?.recurring ?? []).map((x) => x.mrr))

  return (
    <>
      <PageHeader
        title="Statistiques"
        description="Performance commerciale sur la période"
        actions={
          <Segmented
            value={months}
            onChange={setMonths}
            options={[3, 6, 12, 24].map((m) => ({ value: m, label: m === 12 ? '12 mois' : m === 24 ? '24 mois' : `${m} mois` }))}
          />
        }
      />

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi icon={Euro} label="CA signé (HT)" value={moneyShort(s.signed_total)} sub={`${s.signed_count} devis accepté${s.signed_count > 1 ? 's' : ''}${s.average_deal ? ` · panier moyen ${moneyShort(s.average_deal)}` : ''}`} />
            <Kpi icon={Percent} label="Taux de conversion" value={pct(s.conversion_rate)} sub={`${s.new_contacts} nouveaux prospects · ${pct(s.lost_rate)} perdus`} />
            <Kpi icon={FileCheck2} label="Devis acceptés" value={pct(s.quote_acceptance_rate)} sub="des devis tranchés (acceptés, refusés, expirés)" />
            <Kpi icon={Repeat} label="Revenu récurrent" value={`${moneyShort(s.mrr)} /mois`} sub={`${moneyShort(s.arr)} /an · ${s.active_clients} client${s.active_clients > 1 ? 's' : ''} actif${s.active_clients > 1 ? 's' : ''}`} />
            <Kpi icon={Timer} label="Délai moyen de signature" value={days(s.avg_signature_days)} sub="de l'envoi du devis à son acceptation" />
            <Kpi icon={Handshake} label="Délai moyen de conversion" value={days(s.avg_conversion_days)} sub="du premier contact à la signature client" />
            <Kpi icon={TrendingUp} label="Conversions" value={s.conversions} sub="prospects devenus clients" />
            <Kpi icon={Users} label="Nouveaux contacts" value={s.new_contacts} sub="prospects créés sur la période" />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard
              icon={Euro}
              title="Chiffre d'affaires signé"
              description="Montant HT des devis acceptés, par mois de signature"
              data={monthly.map((m) => ({ label: m.label, full: m.full, values: [m.signed] }))}
              table={monthly.map((m) => ({ full: m.full, values: [m.signed] }))}
              series={[{ name: 'CA signé' }]}
              format={(n) => (n >= 10000 ? compact(n) : money(n).replace(',00', ''))}
            />
            <ChartCard
              icon={TrendingUp}
              title="Prospects et conversions"
              description="Nouveaux prospects créés et prospects devenus clients"
              data={monthly.map((m) => ({ label: m.label, full: m.full, values: [m.new_contacts, m.conversions] }))}
              table={monthly.map((m) => ({ full: m.full, values: [m.new_contacts, m.conversions] }))}
              series={[{ name: 'Nouveaux prospects' }, { name: 'Conversions' }]}
              format={(n) => String(Math.round(n))}
              integer
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card>
              <CardHeader title="Pipeline actuel" description="Prospects par étape" />
              <ul className="space-y-3 p-4 sm:p-5">
                {data.funnel.map((f) => {
                  const st = STAGES.find((x) => x.value === f.stage)
                  return (
                    <li key={f.stage}>
                      <div className="mb-1 flex items-baseline justify-between text-sm">
                        <span className="text-slate-700">{st?.label}</span>
                        <span className="text-slate-900 tabular-nums"><strong>{f.count}</strong>{f.value > 0 && <span className="text-xs text-slate-500"> · {moneyShort(f.value)}</span>}</span>
                      </div>
                      <HBar value={f.count} max={maxFunnel} />
                    </li>
                  )
                })}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Sources des prospects" description="Prospects créés sur la période et taux de conversion" />
              {data.sources.length === 0 ? (
                <EmptyState title="Aucun prospect sur la période" className="py-10" />
              ) : (
                <ul className="space-y-3 p-4 sm:p-5">
                  {data.sources.map((x) => (
                    <li key={x.source}>
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate text-slate-700">{SOURCES[x.source] ?? 'Non renseignée'}</span>
                        <span className="shrink-0 text-slate-900 tabular-nums"><strong>{x.contacts}</strong> <span className="text-xs text-slate-500">· {pct(x.rate)} convertis</span></span>
                      </div>
                      <HBar value={x.contacts} max={maxSource} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Revenus récurrents" description="Par type de contrat (clients actifs, mensualisé)" />
              {data.recurring.length === 0 ? (
                <EmptyState title="Aucun client actif" className="py-10" />
              ) : (
                <ul className="space-y-3 p-4 sm:p-5">
                  {data.recurring.map((x) => (
                    <li key={x.contract_type}>
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate text-slate-700">{CONTRACT_TYPES[x.contract_type] ?? 'Non renseigné'}</span>
                        <span className="shrink-0 text-slate-900 tabular-nums"><strong>{moneyShort(x.mrr)}</strong><span className="text-xs text-slate-500"> /mois · {x.clients} client{x.clients > 1 ? 's' : ''}</span></span>
                      </div>
                      <HBar value={x.mrr} max={maxMrr} color={SERIES_COLORS[1]} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {data.team.length > 1 && (
            <Card className="overflow-hidden">
              <CardHeader icon={Users} title="Équipe" description="Activité et résultats par responsable sur la période" />
              <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-xs text-slate-500">
                      <th className="px-4 py-2.5 font-medium sm:px-5">Responsable</th>
                      <th className="px-4 py-2.5 text-right font-medium">Prospects en cours</th>
                      <th className="px-4 py-2.5 text-right font-medium">Relances</th>
                      <th className="px-4 py-2.5 text-right font-medium">Conversions</th>
                      <th className="px-4 py-2.5 text-right font-medium sm:pr-5">CA signé</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.team.map((t) => (
                      <tr key={t.user_id ?? 'none'}>
                        <td className="px-4 py-2.5 font-medium text-slate-900 sm:px-5">{t.name}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{t.open_prospects}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{t.user_id ? t.interactions : '—'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{t.conversions}</td>
                        <td className="px-4 py-2.5 text-right font-medium text-slate-900 tabular-nums sm:pr-5">{money(t.signed)} <span className="text-xs font-normal text-slate-500">({t.signed_count})</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </>
  )
}
