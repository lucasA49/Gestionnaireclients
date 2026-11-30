import { cn } from '../../lib/cn.js'

export function Card({ className, children, ...props }) {
  return (
    <div className={cn('min-w-0 rounded-xl border border-slate-200/80 bg-surface shadow-xs', className)} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ title, description, icon: Icon, action, className }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && <Icon className="size-4 shrink-0 text-slate-400" />}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900">{title}</h3>
          {description && <p className="truncate text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

// Liste « libellé : valeur » pour les fiches
export function InfoList({ items }) {
  return (
    <dl className="divide-y divide-slate-100">
      {items.filter(Boolean).map(({ label, value, icon: Icon }) => (
        <div key={label} className="flex items-start gap-3 px-4 py-2.5 text-sm sm:px-5">
          <dt className="flex w-28 shrink-0 items-center gap-2 text-slate-500 sm:w-36">
            {Icon && <Icon className="size-3.5 text-slate-400" />}
            {label}
          </dt>
          <dd className="min-w-0 flex-1 break-words text-slate-900">{value || <span className="text-slate-300">—</span>}</dd>
        </div>
      ))}
    </dl>
  )
}
