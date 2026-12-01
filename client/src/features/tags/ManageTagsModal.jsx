import { useState } from 'react'
import { toast } from 'sonner'
import { Trash2, Tag, Check } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/Form.jsx'
import { EmptyState } from '../../components/ui/States.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { useTags } from './useTags.js'
import { TAG_COLORS } from './colors.js'
import { tagService } from '../../services/index.js'
import { cn } from '../../lib/cn.js'

function Row({ tag, onSaved }) {
  const confirm = useConfirm()
  const [name, setName] = useState(tag.name)

  async function save(changes) {
    try {
      await tagService.update(tag.id, changes)
      onSaved()
    } catch (err) {
      toast.error(err.message)
      setName(tag.name)
    }
  }

  async function remove() {
    const ok = await confirm({
      title: 'Supprimer cette étiquette ?',
      message: `« ${tag.name} » sera retirée de ${tag.contact_count} contact${tag.contact_count > 1 ? 's' : ''}. Les contacts ne sont pas supprimés.`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    await tagService.remove(tag.id)
    toast.success('Étiquette supprimée')
    onSaved()
  }

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== tag.name && save({ name })} maxLength={40} aria-label="Nom" />
        <span className="shrink-0 text-xs text-slate-500 tabular-nums">{tag.contact_count} contact{tag.contact_count > 1 ? 's' : ''}</span>
      </div>
      <div className="flex items-center gap-1">
        {TAG_COLORS.map((c) => (
          <button key={c.value} type="button" title={c.label} aria-label={c.label} onClick={() => save({ color: c.value })} className={cn('flex size-6 items-center justify-center rounded-full', c.dot)}>
            {tag.color === c.value && <Check className="size-3.5 text-white" />}
          </button>
        ))}
        <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={remove} aria-label="Supprimer" title="Supprimer" className="ml-1" />
      </div>
    </li>
  )
}

/** Gestion des étiquettes : renommer, changer la couleur, supprimer */
export default function ManageTagsModal({ open, onClose, onChanged }) {
  const { tags, refresh } = useTags()
  const saved = async () => {
    await refresh()
    onChanged?.()
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Étiquettes" description="Partagées par toute l'équipe. Créez-en depuis la fiche d'un contact." footer={<Button onClick={onClose}>Fermer</Button>}>
      {tags.length === 0 ? (
        <EmptyState icon={Tag} title="Aucune étiquette" description="Ajoutez des étiquettes (VIP, Salon 2026, Urgent…) depuis la fiche d'un contact." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {tags.map((t) => <Row key={`${t.id}-${t.name}-${t.color}`} tag={t} onSaved={saved} />)}
        </ul>
      )}
    </Modal>
  )
}
