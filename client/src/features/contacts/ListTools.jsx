import { FileUp, FileDown, ArrowUpDown } from 'lucide-react'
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
