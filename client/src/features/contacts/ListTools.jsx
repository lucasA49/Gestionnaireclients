import { useState } from 'react'
import { FileUp, FileDown, ArrowUpDown, Settings2 } from 'lucide-react'
import { useTags } from '../tags/useTags.js'
import ManageTagsModal from '../tags/ManageTagsModal.jsx'
import Button from '../../components/ui/Button.jsx'
import Menu from '../../components/ui/Menu.jsx'
import { Select } from '../../components/ui/Form.jsx'
import { useTeam } from './useTeam.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { downloadCsv } from '../../lib/csv.js'
import { exportRows } from './contactCsv.js'
import { todayIso } from '../../lib/format.js'

/** Filtre « responsable » : tous, mes contacts, non attribués, ou un collègue */
export function OwnerFilter({ value, onChange, className }) {
  const team = useTeam()
  const { user } = useAuth()
  return (
    <div className={className}>
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Responsable"
        placeholder="Toute l'équipe"
        options={[
          { value: 'me', label: 'Mes contacts' },
          { value: 'none', label: 'Non attribués' },
          ...team.filter((u) => u.id !== user.id).map((u) => ({ value: u.id, label: u.name })),
        ]}
      />
    </div>
  )
}

/** Filtre par étiquette + accès à la gestion des étiquettes */
export function TagFilter({ value, onChange, onTagsChanged, className }) {
  const { tags } = useTags()
  const [manage, setManage] = useState(false)
  return (
    <div className={className}>
      <div className="flex gap-1">
        <div className="min-w-0 flex-1">
          <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Étiquette" placeholder="Étiquettes" options={tags.map((t) => ({ value: t.id, label: `${t.name} (${t.contact_count})` }))} />
        </div>
        <Button size="icon" variant="ghost" icon={Settings2} onClick={() => setManage(true)} aria-label="Gérer les étiquettes" title="Gérer les étiquettes" className="sm:h-9 sm:w-9" />
      </div>
      <ManageTagsModal
        open={manage}
        onClose={() => setManage(false)}
        onChanged={() => {
          if (value && !tags.some((t) => t.id === value)) onChange('')
          onTagsChanged?.()
        }}
      />
    </div>
  )
}

/** Bouton Importer / Exporter (CSV compatible Excel) */
export function ImportExportMenu({ kind, rows, onImport }) {
  const label = kind === 'client' ? 'clients' : 'prospects'
  return (
    <Menu
      trigger={(props) => (
        <Button icon={ArrowUpDown} {...props}>
          <span className="hidden sm:inline">Import / export</span>
          <span className="sm:hidden">CSV</span>
        </Button>
      )}
      items={[
        { label: `Importer des ${label}`, description: 'Depuis un fichier CSV / Excel', icon: FileUp, onClick: onImport },
        {
          label: `Exporter (${rows.length})`,
          description: 'Liste affichée, au format CSV pour Excel',
          icon: FileDown,
          onClick: () => downloadCsv(`${label}-${todayIso()}.csv`, exportRows(rows, kind)),
        },
      ]}
    />
  )
}
