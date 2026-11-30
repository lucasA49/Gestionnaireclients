import { Loader2, AlertCircle } from 'lucide-react'
import { cn } from '../../lib/cn.js'

export function Spinner({ className }) {
  return <Loader2 className={cn('size-5 animate-spin text-indigo-500', className)} />
}

export function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Spinner className="size-6" />
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-rose-100 bg-rose-50/50 px-6 py-12 text-center">
      <AlertCircle className="size-8 text-rose-400" />
      <p className="mt-3 text-sm font-medium text-rose-900">Impossible de charger les données</p>
      <p className="mt-1 text-sm text-rose-700/80">{error?.message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 text-sm font-medium text-rose-700 underline underline-offset-4">
          Réessayer
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {Icon && (
        <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-b from-indigo-50 to-surface ring-1 ring-indigo-100">
          <Icon className="size-6 text-indigo-500" />
        </div>
      )}
      <p className="mt-4 text-sm font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-md bg-slate-100', className)} />
}
