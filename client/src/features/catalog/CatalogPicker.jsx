import { useEffect, useMemo, useState } from 'react'
import { Search, Package, Plus, Check } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/Form.jsx'
import { EmptyState, Spinner } from '../../components/ui/States.jsx'
import { catalogService } from '../../services/index.js'
import { money } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

/** Choix d'une ou plusieurs prestations du catalogue à ajouter au devis */
export default function CatalogPicker({ open, onClose, onPick }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState([])

  useEffect(() => {
    if (!open) return
    setSearch('')
    setSelected([])
    setError(null)
    catalogService.list().then(setItems).catch(setError)
  }, [open])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (items ?? []).filter((i) => !q || [i.name, i.description, i.category].some((v) => v?.toLowerCase().includes(q)))
  }, [items, search])

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  function add() {
    onPick(items.filter((i) => selected.includes(i.id)))
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Ajouter depuis le catalogue"
      description="Sélectionnez une ou plusieurs prestations"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" icon={Plus} onClick={add} disabled={!selected.length}>
            Ajouter{selected.length ? ` (${selected.length})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input icon={Search} placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
        {error ? (
          <p className="text-sm text-rose-600">{error.message}</p>
        ) : !items ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Package} title={items.length ? 'Aucun résultat' : 'Catalogue vide'} description={items.length ? '' : 'Ajoutez vos prestations dans le menu Catalogue.'} className="py-8" />
        ) : (
          <ul className="space-y-1.5">
            {filtered.map((i) => {
              const on = selected.includes(i.id)
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => toggle(i.id)}
                    className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left ring-1 transition', on ? 'bg-indigo-50 ring-indigo-200' : 'ring-slate-200 hover:bg-slate-50')}
                  >
                    <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md ring-1', on ? 'bg-indigo-600 text-white ring-indigo-600' : 'bg-surface ring-slate-300')}>
                      {on && <Check className="size-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-medium text-slate-900">{i.name}</span>
                        <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">{money(i.unit_price)}<span className="text-xs font-normal text-slate-400">{i.unit ? ` / ${i.unit}` : ''}</span></span>
                      </span>
                      {(i.category || i.description) && (
                        <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{[i.category, i.description].filter(Boolean).join(' · ')}</span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Modal>
  )
}
