import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { UploadCloud, FileText, FileImage, FileSpreadsheet, FileArchive, File, Download, Eye, Trash2 } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import { Select } from '../../components/ui/Form.jsx'
import Badge from '../../components/ui/Badge.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { documentService } from '../../services/index.js'
import { DOCUMENT_CATEGORIES, DOCUMENT_EXTENSIONS, MAX_UPLOAD_MB, toOptions } from '../../lib/constants.js'
import { dateTime } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

const ext = (name) => name.split('.').pop().toLowerCase()
const PREVIEWABLE = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp'])

function FileIcon({ name, className }) {
  const e = ext(name)
  const Icon = e === 'pdf' || ['doc', 'docx', 'odt', 'txt'].includes(e)
    ? FileText
    : ['png', 'jpg', 'jpeg', 'webp'].includes(e)
      ? FileImage
      : ['xls', 'xlsx', 'ods', 'csv'].includes(e)
        ? FileSpreadsheet
        : e === 'zip'
          ? FileArchive
          : File
  return <Icon className={className} />
}

export const fileSize = (n) => (n < 1024 ? `${n} o` : n < 1024 * 1024 ? `${Math.round(n / 1024)} Ko` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`)

/** Documents d'un contact : contrats signés, cahiers des charges… (glisser-déposer ou parcourir) */
export default function DocumentsPanel({ contactId, documents, onChange }) {
  const confirm = useConfirm()
  const inputRef = useRef(null)
  const [category, setCategory] = useState('')
  const [drag, setDrag] = useState(false)
  const [uploads, setUploads] = useState([]) // [{ name, progress }]

  async function send(files) {
    const list = [...files]
    for (const file of list) {
      if (!DOCUMENT_EXTENSIONS.includes(ext(file.name))) {
        toast.error(`${file.name} : format non accepté`)
        continue
      }
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
        toast.error(`${file.name} : fichier trop volumineux (max ${MAX_UPLOAD_MB} Mo)`)
        continue
      }
      const id = crypto.randomUUID()
      setUploads((u) => [...u, { id, name: file.name, progress: 0 }])
      try {
        await documentService.upload(contactId, file, {
          category: category || undefined,
          onProgress: (p) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x))),
        })
        toast.success(`${file.name} ajouté`)
      } catch (err) {
        toast.error(`${file.name} : ${err.message}`)
      } finally {
        setUploads((u) => u.filter((x) => x.id !== id))
      }
    }
    onChange?.()
  }

  async function remove(doc) {
    if (!(await confirm({ title: 'Supprimer ce document ?', message: `« ${doc.original_name} » sera définitivement supprimé.`, confirmLabel: 'Supprimer', danger: true }))) return
    try {
      await documentService.remove(doc.id)
      toast.success('Document supprimé')
      onChange?.()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          send(e.dataTransfer.files)
        }}
        className={cn('rounded-xl border-2 border-dashed p-5 text-center transition', drag ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200')}
      >
        <UploadCloud className="mx-auto size-8 text-indigo-400" />
        <p className="mt-2 text-sm text-slate-700">
          <span className="hidden sm:inline">Glissez vos fichiers ici ou </span>
          <button type="button" onClick={() => inputRef.current?.click()} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            <span className="sm:hidden">Choisir des fichiers</span>
            <span className="hidden sm:inline">parcourez</span>
          </button>
        </p>
        <p className="mt-1 text-xs text-slate-500">PDF, images, Word, Excel, ZIP… · {MAX_UPLOAD_MB} Mo maximum</p>
        <div className="mx-auto mt-3 max-w-56">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} options={toOptions(DOCUMENT_CATEGORIES)} placeholder="Catégorie (facultatif)" aria-label="Catégorie" />
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          accept={DOCUMENT_EXTENSIONS.map((e) => `.${e}`).join(',')}
          onChange={(e) => {
            send(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {uploads.map((u) => (
        <div key={u.id} className="rounded-lg px-3 py-2 ring-1 ring-slate-200">
          <p className="truncate text-sm text-slate-700">{u.name}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${Math.round(u.progress * 100)}%` }} />
          </div>
        </div>
      ))}

      {documents.length === 0 && !uploads.length ? (
        <p className="py-4 text-center text-sm text-slate-500">Aucun document pour le moment.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
          {documents.map((d) => (
            <li key={d.id} className="group flex items-center gap-3 px-3 py-2.5 sm:px-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100"><FileIcon name={d.original_name} className="size-4 text-slate-500" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900" title={d.original_name}>{d.original_name}</p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  {d.category && <Badge tone="indigo" className="py-0">{DOCUMENT_CATEGORIES[d.category]}</Badge>}
                  <span>{fileSize(d.size)}</span>
                  <span>· {dateTime(d.created_at)}</span>
                  {d.uploaded_by_name && <span className="hidden sm:inline">· {d.uploaded_by_name}</span>}
                </p>
              </div>
              <div className="flex shrink-0">
                {PREVIEWABLE.has(ext(d.original_name)) && (
                  <Button size="icon" variant="ghost" icon={Eye} href={documentService.url(d.id, true)} target="_blank" rel="noopener" aria-label="Ouvrir" title="Ouvrir" />
                )}
                <Button size="icon" variant="ghost" icon={Download} href={documentService.url(d.id)} aria-label="Télécharger" title="Télécharger" />
                <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={() => remove(d)} aria-label="Supprimer" title="Supprimer" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
