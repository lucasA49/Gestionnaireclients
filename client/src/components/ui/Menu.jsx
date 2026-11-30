import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn.js'

/**
 * Menu déroulant simple.
 * <Menu trigger={(props) => <Button {...props}>…</Button>} items={[{ label, icon, onClick, danger }]} />
 */
export default function Menu({ trigger, items, align = 'right' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'menu' })}
      {open && (
        <div role="menu" className={cn('animate-pop-in absolute top-full z-40 mt-1.5 min-w-52 rounded-xl bg-surface p-1 shadow-lg ring-1 ring-slate-200', align === 'right' ? 'right-0' : 'left-0')}>
          {items.filter(Boolean).map(({ label, icon: Icon, onClick, danger, description }) => (
            <button
              key={label}
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false)
                onClick()
              }}
              className={cn('flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition', danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-50')}
            >
              {Icon && <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />}
              <span>
                <span className="block font-medium">{label}</span>
                {description && <span className="block text-xs text-slate-500">{description}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
