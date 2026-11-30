import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn.js'

/**
 * Fenêtre modale.
 * side = true -> panneau latéral (formulaires longs), sinon centrée.
 */
export default function Modal({ open, onClose, title, description, side = false, size = 'md', footer, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [open, onClose])

  if (!open) return null

  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-3xl' }

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div className="animate-fade-in absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cn(
          'pointer-events-none absolute inset-0 flex',
          side ? 'justify-end' : 'items-end justify-center p-0 sm:items-center sm:p-4',
        )}
      >
        <div
          role="dialog"
          aria-modal="true"
          className={cn(
            'pointer-events-auto flex w-full flex-col bg-white shadow-2xl',
            side
              ? cn('animate-slide-in h-full', widths[size])
              : cn('animate-pop-in max-h-[92vh] rounded-t-2xl sm:rounded-2xl', widths[size]),
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
            </div>
            <button onClick={onClose} className="-mr-2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Fermer">
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">{children}</div>
          {footer && (
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:rounded-b-2xl sm:px-6">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
