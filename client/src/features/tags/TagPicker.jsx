import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Check, X, Tag } from 'lucide-react'
import { useTags } from './useTags.js'
import { TAG_COLORS } from './colors.js'
import { tagService } from '../../services/index.js'
import { TONES } from '../../components/ui/Badge.jsx'
import { cn } from '../../lib/cn.js'

/**
 * Choix des étiquettes d'un contact, avec création à la volée.
 * value : identifiants sélectionnés · onChange(ids)
 */
export default function TagPicker({ value = [], onChange, placeholder = 'Ajouter une étiquette…' }) {
  const { tags, refresh } = useTags()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const ref = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const selected = value.map((id) => tags.find((t) => t.id === id)).filter(Boolean)
  const term = q.trim()
  const options = useMemo(() => tags.filter((t) => !term || t.name.toLowerCase().includes(term.toLowerCase())), [tags, term])
  const exact = tags.some((t) => t.name.toLowerCase() === term.toLowerCase())

  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])

  async function create() {
    if (!term || exact) return
    setCreating(true)
    try {
      const color = TAG_COLORS[tags.length % TAG_COLORS.length].value
      const tag = await tagService.create({ name: term, color })
      await refresh()
      onChange([...value, tag.id])
      setQ('')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div ref={ref} className="relative">
      <div
        onClick={() => {
          setOpen(true)
          inputRef.current?.focus()
        }}
        className="flex min-h-10 cursor-text flex-wrap items-center gap-1.5 rounded-lg bg-surface px-2 py-1.5 ring-1 ring-slate-200 ring-inset focus-within:ring-2 focus-within:ring-indigo-500 sm:min-h-9"
      >
        {selected.map((t) => (
          <span key={t.id} className={cn('inline-flex items-center gap-1 rounded-md py-0.5 pr-1 pl-2 text-xs font-medium ring-1 ring-inset', TONES[t.color])}>
            {t.name}
            <button type="button" onClick={(e) => (e.stopPropagation(), toggle(t.id))} className="rounded p-0.5 opacity-60 hover:opacity-100" aria-label={`Retirer ${t.name}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (options[0] && term && options[0].name.toLowerCase() === term.toLowerCase()) toggle(options[0].id)
              else create()
            } else if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1))
            else if (e.key === 'Escape') setOpen(false)
          }}
          placeholder={selected.length ? '' : placeholder}
          maxLength={40}
          className="min-w-24 flex-1 bg-transparent px-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-sm"
          aria-label="Étiquettes"
        />
      </div>
      {open && (
        <div className="animate-pop-in absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl bg-surface p-1 shadow-lg ring-1 ring-slate-200">
          {options.map((t) => {
            const on = value.includes(t.id)
            return (
              <button key={t.id} type="button" onClick={() => toggle(t.id)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-slate-50">
                <span className={cn('size-2 rounded-full', TAG_COLORS.find((c) => c.value === t.color)?.dot)} />
                <span className="flex-1 text-slate-800">{t.name}</span>
                {on && <Check className="size-4 text-indigo-600" />}
              </button>
            )
          })}
          {term && !exact && (
            <button type="button" onClick={create} disabled={creating} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300">
              <Plus className="size-4" /> Créer « {term} »
            </button>
          )}
          {!options.length && !term && (
            <p className="flex items-center gap-2 px-2.5 py-2 text-xs text-slate-500"><Tag className="size-3.5" /> Tapez un nom pour créer votre première étiquette</p>
          )}
        </div>
      )}
    </div>
  )
}
