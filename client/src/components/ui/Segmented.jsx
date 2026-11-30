import { cn } from '../../lib/cn.js'

// Sélecteur à onglets compact (vue tableau / kanban, filtres de statut…)
export default function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cn('inline-flex rounded-lg bg-slate-100 p-0.5', className)}>
      {options.map((o) => {
        const Icon = o.icon
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium whitespace-nowrap transition',
              active ? 'bg-surface text-slate-900 shadow-xs ring-1 ring-slate-200/60' : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {Icon && <Icon className="size-3.5" />}
            {o.label}
            {o.count !== undefined && (
              <span className={cn('rounded px-1 text-[11px] tabular-nums', active ? 'bg-slate-100 text-slate-600' : 'text-slate-400')}>
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
