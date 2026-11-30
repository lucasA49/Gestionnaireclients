import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Search, Package, Pencil, Trash2, Archive, ArchiveRestore } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import { Input, Toggle } from '../components/ui/Form.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { useConfirm } from '../components/ui/Confirm.jsx'
import CatalogFormModal from '../features/catalog/CatalogFormModal.jsx'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { catalogService, settingsService } from '../services/index.js'
import { money } from '../lib/format.js'
import { vatLabel } from '../features/quotes/vat.js'
import { cn } from '../lib/cn.js'

export default function Catalog() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const confirm = useConfirm()
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState(null) // null | 'new' | item
  const { data, loading, error, reload } = useFetch(() => catalogService.list(isAdmin), [isAdmin])
  const { data: settings } = useFetch(() => settingsService.get(), [])

  const categories = useMemo(() => [...new Set((data ?? []).map((i) => i.category).filter(Boolean))].sort(), [data])
  const groups = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = (data ?? []).filter(
      (i) => (showArchived || i.is_active) && (!q || [i.name, i.description, i.category].some((v) => v?.toLowerCase().includes(q))),
    )
    const map = new Map()
    for (const i of list) {
      const key = i.category || 'Sans catégorie'
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(i)
    }
    return [...map.entries()]
  }, [data, search, showArchived])

  async function toggleActive(item) {
    try {
      await catalogService.update(item.id, { is_active: !item.is_active })
      toast.success(item.is_active ? 'Prestation archivée' : 'Prestation réactivée')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function remove(item) {
    const ok = await confirm({
      title: 'Supprimer cette prestation ?',
      message: `« ${item.name} » sera retirée du catalogue. Les devis existants ne sont pas modifiés.`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await catalogService.remove(item.id)
      toast.success('Prestation supprimée')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const activeCount = (data ?? []).filter((i) => i.is_active).length

  return (
    <>
      <PageHeader
        title="Catalogue"
        description={data ? `${activeCount} prestation${activeCount > 1 ? 's' : ''} · ajoutées à vos devis en un clic` : 'Vos prestations et tarifs habituels'}
        actions={isAdmin && <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Nouvelle prestation</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1 sm:max-w-xs">
          <Input icon={Search} placeholder="Rechercher une prestation…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {isAdmin && <Toggle checked={showArchived} onChange={setShowArchived} label="Afficher les prestations archivées" />}
      </div>

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={Package}
            title={data.length ? 'Aucun résultat' : 'Votre catalogue est vide'}
            description={
              data.length
                ? 'Modifiez votre recherche.'
                : isAdmin
                  ? 'Enregistrez vos prestations habituelles (site vitrine, maintenance, journée de développement…) pour remplir vos devis plus vite.'
                  : "Un administrateur peut ajouter les prestations habituelles de l'entreprise."
            }
            action={isAdmin && !data.length && <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Ajouter une prestation</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map(([category, items]) => (
            <section key={category}>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">{category} <span className="text-slate-400">· {items.length}</span></h2>
              <Card className="divide-y divide-slate-100">
                {items.map((i) => (
                  <div key={i.id} className={cn('flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5', !i.is_active && 'opacity-60')}>
                    <div className="flex min-w-0 flex-1 gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50"><Package className="size-4 text-indigo-500" /></span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                          {i.name}
                          {!i.is_active && <Badge tone="slate">Archivée</Badge>}
                        </p>
                        {i.description && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{i.description}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-12 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <p className="font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                          {money(i.unit_price)} <span className="text-xs font-normal text-slate-400">HT{i.unit ? ` / ${i.unit}` : ''}</span>
                        </p>
                        <p className="text-xs text-slate-500">{settings?.vat_exempt ? 'TVA non applicable' : `TVA ${vatLabel(i.vat_rate)}`}</p>
                      </div>
                      {isAdmin && (
                        <div className="ml-auto flex gap-0.5 sm:ml-2">
                          <Button size="icon" variant="ghost" icon={Pencil} onClick={() => setEditing(i)} aria-label="Modifier" title="Modifier" />
                          <Button size="icon" variant="ghost" icon={i.is_active ? Archive : ArchiveRestore} onClick={() => toggleActive(i)} aria-label={i.is_active ? 'Archiver' : 'Réactiver'} title={i.is_active ? 'Archiver' : 'Réactiver'} />
                          <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={() => remove(i)} aria-label="Supprimer" title="Supprimer" />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}

      <CatalogFormModal
        open={!!editing}
        onClose={() => setEditing(null)}
        item={editing === 'new' ? null : editing}
        categories={categories}
        defaultVat={settings?.default_vat_rate ?? 20}
        onSaved={reload}
      />
    </>
  )
}
