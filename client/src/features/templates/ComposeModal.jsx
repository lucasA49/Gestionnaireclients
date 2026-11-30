import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Copy, Mail, MessageSquare, Phone, BellPlus, AlertTriangle, MessageSquareText, Settings2 } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Textarea } from '../../components/ui/Form.jsx'
import { EmptyState, Spinner } from '../../components/ui/States.jsx'
import { templateService, settingsService } from '../../services/index.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { variablesFor, fill, missingVariables, VARIABLES } from './variables.js'
import { CHANNEL_INFO } from './channels.js'
import { fullName } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Message copié')
    return true
  } catch {
    toast.error('Copie impossible : sélectionnez le texte manuellement')
    return false
  }
}

/**
 * Écrire à un contact à partir d'un modèle : le texte est personnalisé, modifiable,
 * puis envoyé avec l'application de l'appareil (email, SMS) ou copié (LinkedIn…).
 * Rien n'est envoyé par le serveur : on garde la main sur chaque message.
 */
export default function ComposeModal({ open, onClose, contact, onLog }) {
  const { user } = useAuth()
  const [templates, setTemplates] = useState(null)
  const [settings, setSettings] = useState(null)
  const [selected, setSelected] = useState(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [used, setUsed] = useState(false)

  useEffect(() => {
    if (!open) return
    setSelected(null)
    setSubject('')
    setBody('')
    setUsed(false)
    Promise.all([templateService.list(), settingsService.get()])
      .then(([t, s]) => {
        setTemplates(t)
        setSettings(s)
      })
      .catch((err) => toast.error(err.message))
  }, [open])

  const vars = useMemo(() => variablesFor(contact, { user, settings }), [contact, user, settings])

  function choose(t) {
    setSelected(t)
    setSubject(fill(t.subject ?? '', vars))
    setBody(fill(t.body, vars))
    setUsed(false)
  }

  const missing = selected ? missingVariables(`${selected.subject ?? ''} ${selected.body}`, vars) : []
  const unresolved = [...new Set([...`${subject} ${body}`.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]))]
  const channel = selected?.channel
  const phone = contact?.phone?.replace(/[^\d+]/g, '')

  const actions = []
  if (channel === 'email' && contact?.email) {
    actions.push({ label: 'Ouvrir dans ma messagerie', icon: Mail, primary: true, href: `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` })
  }
  if (channel === 'sms' && phone) actions.push({ label: 'Ouvrir dans Messages', icon: MessageSquare, primary: true, href: `sms:${phone}?&body=${encodeURIComponent(body)}` })
  if (channel === 'appel' && phone) actions.push({ label: `Appeler ${contact.phone}`, icon: Phone, primary: true, href: `tel:${phone}` })

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Écrire un message"
      description={contact ? `${fullName(contact)}${contact.company ? ` · ${contact.company}` : ''}` : ''}
      footer={
        selected && (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {used && onLog ? (
              <Button icon={BellPlus} onClick={() => onLog({ channel: channel === 'autre' ? 'autre' : channel, notes: `${selected.name}${subject ? ` — ${subject}` : ''}` })} className="sm:mr-auto">
                Noter cette relance
              </Button>
            ) : (
              <span className="hidden sm:mr-auto sm:block" />
            )}
            <Button icon={Copy} onClick={async () => (await copy(subject && channel === 'email' ? `${subject}\n\n${body}` : body)) && setUsed(true)}>Copier</Button>
            {actions.map((a) => (
              <Button key={a.label} variant="primary" icon={a.icon} href={a.href} onClick={() => setUsed(true)}>{a.label}</Button>
            ))}
          </div>
        )
      }
    >
      {!templates ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : templates.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="Aucun modèle de message"
          description="Créez vos messages types dans le menu Modèles de messages."
          action={<Button icon={Settings2} to="/modeles" onClick={onClose}>Gérer les modèles</Button>}
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
          <ul className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 md:mx-0 md:flex-col md:overflow-visible md:px-0">
            {templates.map((t) => {
              const Icon = (CHANNEL_INFO[t.channel] ?? CHANNEL_INFO.autre).icon
              const active = selected?.id === t.id
              return (
                <li key={t.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => choose(t)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ring-1 transition',
                      active ? 'bg-indigo-50 font-medium text-indigo-700 ring-indigo-200' : 'text-slate-700 ring-slate-200 hover:bg-slate-50',
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="truncate">{t.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>

          {!selected ? (
            <div className="flex min-h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Choisissez un modèle : il sera personnalisé pour {contact?.first_name || 'ce contact'}.
            </div>
          ) : (
            <div className="space-y-4">
              {(missing.length > 0 || unresolved.length > 0) && (
                <p className="flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
                  <AlertTriangle className="mt-px size-3.5 shrink-0" />
                  <span>
                    À compléter avant d'envoyer :{' '}
                    {[...new Set([...missing, ...unresolved])].map((k) => VARIABLES.find((v) => v.key === k)?.label.toLowerCase() ?? `{${k}}`).join(', ')}
                  </span>
                </p>
              )}
              {channel === 'email' && (
                <>
                  {!contact?.email && <p className="text-xs text-rose-600">Ce contact n'a pas d'adresse email : copiez le message.</p>}
                  <Field label="Objet">
                    <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </Field>
                </>
              )}
              {(channel === 'sms' || channel === 'appel') && !phone && <p className="text-xs text-rose-600">Ce contact n'a pas de numéro de téléphone.</p>}
              <Field label={channel === 'appel' ? "Script d'appel" : 'Message'}>
                <Textarea rows={12} value={body} onChange={(e) => setBody(e.target.value)} />
              </Field>
              {channel === 'sms' && <p className="text-xs text-slate-500 tabular-nums">{body.length} caractères · {Math.max(1, Math.ceil(body.length / 160))} SMS</p>}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
