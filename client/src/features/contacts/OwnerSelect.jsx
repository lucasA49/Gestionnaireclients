import { useState } from 'react'
import { toast } from 'sonner'
import { Select } from '../../components/ui/Form.jsx'
import { useTeam } from './useTeam.js'
import { contactService } from '../../services/index.js'

/** Changement rapide du responsable d'un contact */
export default function OwnerSelect({ contact, onChanged }) {
  const team = useTeam()
  const [saving, setSaving] = useState(false)

  async function change(e) {
    const owner_id = e.target.value || null
    setSaving(true)
    try {
      await contactService.update(contact.id, { owner_id })
      toast.success(owner_id ? `Attribué à ${team.find((u) => u.id === owner_id)?.name}` : 'Contact non attribué')
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Select
      value={contact.owner_id ?? ''}
      onChange={change}
      disabled={saving}
      options={team.map((u) => ({ value: u.id, label: u.name }))}
      placeholder="Non attribué"
      aria-label="Responsable"
    />
  )
}
