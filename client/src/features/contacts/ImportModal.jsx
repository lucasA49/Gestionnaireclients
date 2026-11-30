import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { UploadCloud, FileSpreadsheet, ArrowRight, CheckCircle2, AlertTriangle, Copy, Download, RotateCcw } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Select, Toggle } from '../../components/ui/Form.jsx'
import { contactService } from '../../services/index.js'
import { parseCsv, readTextFile, downloadCsv } from '../../lib/csv.js'
import { fieldsFor, guessMapping, buildRows, FIELDS } from './contactCsv.js'
import { useTeam } from './useTeam.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { cn } from '../../lib/cn.js'

const MAX_ROWS = 2000

/**
 * Import de contacts depuis un fichier CSV (Excel : « Enregistrer sous → CSV »).
 * 1. choix du fichier  2. correspondance des colonnes  3. vérification  4. import
 */
export default function ImportModal({ open, onClose, kind, onImported }) {
  const { user } = useAuth()
  const team = useTeam()
  const inputRef = useRef(null)
  const [step, setStep] = useState('file') // file | map | check | done
  const [file, setFile] = useState(null)
  const [table, setTable] = useState(null) // { headers, rows }
  const [mapping, setMapping] = useState([])
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [owner, setOwner] = useState('')
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)

  useEffect(() => {
    if (!open) return
    setStep('file')
    setFile(null)
    setTable(null)
    setReport(null)
    setOwner(user.id)
  }, [open, user.id])

  const label = kind === 'client' ? 'clients' : 'prospects'
  const fields = fieldsFor(kind)

  async function load(f) {
    if (!f) return
    if (!/\.(csv|txt)$/i.test(f.name)) return toast.error('Choisissez un fichier .csv (dans Excel : Fichier → Enregistrer sous → CSV)')
    try {
      const { rows } = parseCsv(await readTextFile(f))
      if (rows.length < 2) return toast.error('Le fichier est vide ou ne contient que des en-têtes')
      const [headers, ...data] = rows
      if (data.length > MAX_ROWS) return toast.error(`Maximum ${MAX_ROWS} lignes par import (ce fichier en contient ${data.length})`)
      setFile(f)
      setTable({ headers, rows: data })
      setMapping(guessMapping(headers, kind))
      setStep('map')
    } catch (err) {
      toast.error(`Lecture impossible : ${err.message}`)
    }
  }

  const contacts = useMemo(() => (table ? buildRows(table.rows, mapping) : []), [table, mapping])
  const hasNames = mapping.includes('full_name') || (mapping.includes('first_name') && mapping.includes('last_name'))

  async function run(dry) {
    setBusy(true)
    try {
      const res = await contactService.import({ kind, rows: contacts, skip_duplicates: skipDuplicates, dry_run: dry, owner_id: owner || null })
      setReport(res)
      setStep(dry ? 'check' : 'done')
      if (!dry) {
        toast.success(`${res.created} ${label} importé${res.created > 1 ? 's' : ''}`)
        onImported?.()
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  function downloadTemplate() {
    const cols = fields.filter((f) => !f.importOnly)
    downloadCsv(`modele-import-${label}.csv`, [cols.map((f) => f.label), cols.map((f) => ({ first_name: 'Élodie', last_name: 'Martin', email: 'elodie@exemple.fr', company: 'Boulangerie Martin', city: 'Angers', source: 'LinkedIn' })[f.key] ?? '')])
  }

  const footer = {
    file: <Button onClick={onClose}>Annuler</Button>,
    map: (
      <>
        <Button icon={RotateCcw} onClick={() => setStep('file')}>Autre fichier</Button>
        <Button variant="primary" icon={ArrowRight} onClick={() => run(true)} loading={busy} disabled={!hasNames}>Vérifier</Button>
      </>
    ),
    check: (
      <>
        <Button onClick={() => setStep('map')}>Retour</Button>
        <Button variant="primary" onClick={() => run(false)} loading={busy} disabled={!report?.ready}>
          Importer {report?.ready ?? 0} {label}
        </Button>
      </>
    ),
    done: <Button variant="primary" onClick={onClose}>Terminer</Button>,
  }[step]

  return (
    <Modal open={open} onClose={onClose} size="xl" title={`Importer des ${label}`} description={file ? `${file.name} · ${table?.rows.length ?? 0} lignes` : 'Depuis un fichier CSV (Excel, Google Sheets, export d’un autre outil…)'} footer={footer}>
      {step === 'file' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              load(e.dataTransfer.files[0])
            }}
            onClick={() => inputRef.current?.click()}
            className={cn('cursor-pointer rounded-xl border-2 border-dashed px-6 py-10 text-center transition', drag ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:border-indigo-300')}
          >
            <UploadCloud className="mx-auto size-10 text-indigo-400" />
            <p className="mt-3 text-sm font-medium text-slate-800">Glissez votre fichier CSV ici ou cliquez pour le choisir</p>
            <p className="mt-1 text-xs text-slate-500">Séparateur « ; » ou « , » · première ligne = noms des colonnes · {MAX_ROWS} lignes maximum</p>
            <input ref={inputRef} type="file" accept=".csv,text/csv,.txt" hidden onChange={(e) => load(e.target.files[0])} />
          </div>
          <div className="flex flex-col gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-100 sm:flex-row sm:items-center">
            <FileSpreadsheet className="hidden size-5 shrink-0 text-slate-400 sm:block" />
            <p className="flex-1">Fichier Excel ? <strong>Fichier → Enregistrer sous → CSV UTF-8</strong>. Les colonnes sont reconnues automatiquement.</p>
            <Button size="sm" icon={Download} onClick={downloadTemplate}>Modèle de fichier</Button>
          </div>
        </div>
      )}

      {step === 'map' && table && (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium text-slate-900">Correspondance des colonnes</p>
            <div className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
              {table.headers.map((h, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)] gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-3 sm:px-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{h || `Colonne ${i + 1}`}</p>
                    <p className="truncate text-xs text-slate-500">{table.rows.slice(0, 3).map((r) => r[i]).filter(Boolean).join(' · ') || '—'}</p>
                  </div>
                  <ArrowRight className="hidden size-4 text-slate-300 sm:block" />
                  <Select
                    value={mapping[i]}
                    onChange={(e) => setMapping((m) => m.map((v, j) => (j === i ? e.target.value : v)))}
                    options={fields.map((f) => ({ value: f.key, label: f.label }))}
                    placeholder="— Ne pas importer —"
                    aria-label={`Champ pour ${h}`}
                  />
                </div>
              ))}
            </div>
            {!hasNames && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-600">
                <AlertTriangle className="size-3.5" /> Associez au moins « Prénom » et « Nom » (ou « Nom complet »).
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Responsable des contacts importés</span>
              <Select value={owner} onChange={(e) => setOwner(e.target.value)} options={team.map((u) => ({ value: u.id, label: u.name }))} placeholder="Non attribué" />
            </label>
            <div className="sm:pt-6">
              <Toggle checked={skipDuplicates} onChange={setSkipDuplicates} label="Ignorer les doublons" description="Même adresse email qu'un contact existant" />
            </div>
          </div>
        </div>
      )}

      {(step === 'check' || step === 'done') && report && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: step === 'done' ? 'Importés' : 'Prêts à importer', value: step === 'done' ? report.created : report.ready, tone: 'text-emerald-600', icon: CheckCircle2 },
              { label: 'Doublons ignorés', value: report.duplicates.length, tone: 'text-amber-600', icon: Copy },
              { label: 'Lignes en erreur', value: report.errors.length, tone: 'text-rose-600', icon: AlertTriangle },
            ].map((s) => (
              <div key={s.label} className="rounded-xl p-3 text-center ring-1 ring-slate-200">
                <s.icon className={cn('mx-auto size-5', s.tone)} />
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">{s.value}</p>
                <p className="text-xs text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
          {report.errors.length > 0 && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-900">Lignes ignorées (à corriger dans le fichier)</p>
              <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg text-sm ring-1 ring-slate-200">
                {report.errors.map((e) => (
                  <li key={e.row} className="flex gap-3 px-3 py-1.5">
                    <span className="w-16 shrink-0 text-slate-500 tabular-nums">Ligne {e.row + 1}</span>
                    <span className="text-rose-700">{e.message.replace(/« (\w+) »/g, (m, k) => `« ${FIELDS.find((f) => f.key === k)?.label ?? k} »`)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-slate-500">Les numéros de ligne correspondent à ceux du tableur (en-tête = ligne 1).</p>
            </div>
          )}
          {report.duplicates.length > 0 && (
            <p className="text-xs text-slate-500">Doublons : {report.duplicates.slice(0, 8).map((d) => d.email).join(', ')}{report.duplicates.length > 8 ? '…' : ''}</p>
          )}
          {step === 'done' && <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> Import terminé. Les contacts apparaissent dans la liste.</p>}
        </div>
      )}
    </Modal>
  )
}
