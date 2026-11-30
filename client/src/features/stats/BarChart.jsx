import { useState } from 'react'
import { cn } from '../../lib/cn.js'

// Couleurs des séries, validées (daltonisme, contraste) sur fond clair ET sombre
export const SERIES_COLORS = ['#6366f1', '#0d9488']

function niceMax(v) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)
}

/**
 * Histogramme simple (HTML/CSS, aucune bibliothèque).
 * data : [{ label, full, values: [n, …] }] · series : [{ name }] · format : (n) => texte
 * Survol / toucher d'une colonne : infobulle avec les valeurs exactes.
 */
export default function BarChart({ data, series, format = String, height = 200, integer = false }) {
  const [hover, setHover] = useState(null)
  let max = niceMax(Math.max(0, ...data.flatMap((d) => d.values)))
  if (integer) max = Math.max(2, Math.ceil(max / 2) * 2) // repères entiers : 0, n/2, n
  const ticks = [max, max / 2, 0]
  const many = data.length > 12

  return (
    <div>
      {series.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-600">
          {series.map((s, i) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: SERIES_COLORS[i] }} /> {s.name}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        {/* axe vertical : 3 repères discrets */}
        <div className="flex shrink-0 flex-col justify-between pb-6 text-right text-[10px] text-slate-400 tabular-nums" style={{ height }}>
          {ticks.map((t) => <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{format(t)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col justify-between" style={{ height: height - 24 }}>
            {ticks.map((t) => <div key={t} className={cn('border-t', t === 0 ? 'border-slate-300' : 'border-dashed border-slate-200')} />)}
          </div>
          <div className="relative flex" style={{ height }} onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => (
              <button
                key={d.label + i}
                type="button"
                className="group relative flex h-full min-w-0 flex-1 flex-col justify-end focus:outline-none"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                aria-label={`${d.full ?? d.label} : ${series.map((s, k) => `${s.name} ${format(d.values[k])}`).join(', ')}`}
              >
                <div className={cn('flex items-end justify-center gap-[2px] px-[15%]', hover === i && 'opacity-100')} style={{ height: height - 24 }}>
                  {d.values.map((v, k) => (
                    <div
                      key={k}
                      className={cn('w-full max-w-7 rounded-t-[4px] transition-opacity', hover !== null && hover !== i && 'opacity-40')}
                      style={{ height: `${v > 0 ? Math.max((v / max) * 100, 1.5) : 0}%`, background: SERIES_COLORS[k] }}
                    />
                  ))}
                </div>
                <span className={cn('h-6 truncate pt-1.5 text-center text-[10px] text-slate-500', many && i % 2 === 1 && 'invisible sm:visible')}>{d.label}</span>
              </button>
            ))}
            {hover !== null && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
                style={{ left: `${Math.min(Math.max(((hover + 0.5) / data.length) * 100, 12), 88)}%`, top: 0 }}
              >
                <p className="font-medium">{data[hover].full ?? data[hover].label}</p>
                {series.map((s, k) => (
                  <p key={s.name} className="flex items-center gap-1.5 tabular-nums">
                    {series.length > 1 && <span className="size-2 rounded-sm" style={{ background: SERIES_COLORS[k] }} />}
                    {series.length > 1 && `${s.name} : `}<strong>{format(data[hover].values[k])}</strong>
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
