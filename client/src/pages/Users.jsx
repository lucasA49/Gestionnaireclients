import { useState } from 'react'
import { toast } from 'sonner'
import { UserPlus, Users as UsersIcon, Shield, KeyRound, Trash2, Copy, Check, Mail, UserX, UserCheck, Info, Send } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import Modal from '../components/ui/Modal.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import { Field, Input, Select } from '../components/ui/Form.jsx'
import { PageLoader, ErrorState } from '../components/ui/States.jsx'
import { useConfirm } from '../components/ui/Confirm.jsx'
import { PasswordInput, PasswordStrength } from '../features/auth/PasswordInput.jsx'
import { isPasswordValid } from '../features/auth/password.js'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { userService } from '../services/index.js'
import { dateTime, relativeDay } from '../lib/format.js'

const ROLES = [
  { value: 'user', label: 'Utilisateur', description: 'Prospects, clients, relances et devis' },
  { value: 'admin', label: 'Administrateur', description: 'Tout, plus les utilisateurs et les paramètres' },
]

// Lien copiable quand l'email n'est pas configuré
function LinkBox({ url, emailed, email }) {
  const [copied, setCopied] = useState(false)
  if (emailed) {
    return (
      <div className="flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-100">
        <Mail className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p>Un email contenant le lien a été envoyé à <strong>{email}</strong>.</p>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <div className="flex gap-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-900 ring-1 ring-sky-100">
        <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
        <p>L'envoi d'emails n'est pas configuré : transmettez ce lien à <strong>{email}</strong> par un canal de confiance. Il est personnel et à usage unique.</p>
      </div>
      <div className="flex gap-2">
        <input readOnly value={url} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 rounded-lg bg-slate-50 px-3 font-mono text-xs text-slate-700 ring-1 ring-slate-200" />
        <Button
          icon={copied ? Check : Copy}
          onClick={async () => {
            await navigator.clipboard.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? 'Copié' : 'Copier'}
        </Button>
      </div>
    </div>
  )
}

function CreateUserModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', email: '', role: 'user', mode: 'invite', password: '' })
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  const close = () => {
    setForm({ name: '', email: '', role: 'user', mode: 'invite', password: '' })
    setResult(null)
    onClose()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const { user, invite } = await userService.create({
        name: form.name,
        email: form.email,
        role: form.role,
        password: form.mode === 'password' ? form.password : undefined,
      })
      onCreated()
      if (invite) setResult({ ...invite, email: user.email })
      else {
        toast.success(`Compte de ${user.name} créé`)
        close()
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const valid = form.name && form.email && (form.mode === 'invite' || isPasswordValid(form.password))

  return (
    <Modal
      open={open}
      onClose={close}
      title={result ? 'Invitation prête' : 'Nouvel utilisateur'}
      description={result ? undefined : "L'utilisateur pourra se connecter avec son email."}
      footer={
        result ? (
          <Button variant="primary" onClick={close}>Terminer</Button>
        ) : (
          <>
            <Button onClick={close}>Annuler</Button>
            <Button variant="primary" type="submit" form="user-form" loading={saving} disabled={!valid}>Créer le compte</Button>
          </>
        )
      }
    >
      {result ? (
        <LinkBox {...result} />
      ) : (
        <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom complet" required>
              <Input value={form.name} onChange={set('name')} required autoFocus />
            </Field>
            <Field label="Email" required>
              <Input type="email" value={form.email} onChange={set('email')} required autoComplete="off" />
            </Field>
          </div>
          <Field label="Rôle">
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => set('role')(r.value)}
                  className={`rounded-xl p-3 text-left ring-1 transition ${form.role === r.value ? 'bg-indigo-50 ring-2 ring-indigo-500' : 'bg-surface ring-slate-200 hover:bg-slate-50'}`}
                >
                  <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                    {r.value === 'admin' && <Shield className="size-3.5 text-indigo-500" />}
                    {r.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{r.description}</p>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Mot de passe">
            <Segmented
              value={form.mode}
              onChange={set('mode')}
              options={[
                { value: 'invite', label: "Envoyer une invitation", icon: Send },
                { value: 'password', label: 'Le définir moi-même', icon: KeyRound },
              ]}
            />
          </Field>
          {form.mode === 'invite' ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
              Recommandé : l'utilisateur reçoit un lien (valable 72 h) pour choisir lui-même son mot de passe. Vous ne le connaissez jamais.
            </p>
          ) : (
            <div className="space-y-3">
              <PasswordInput value={form.password} onChange={set('password')} autoComplete="new-password" />
              <PasswordStrength password={form.password} />
            </div>
          )}
        </form>
      )}
    </Modal>
  )
}

export default function Users() {
  const { user: me } = useAuth()
  const confirm = useConfirm()
  const [createOpen, setCreateOpen] = useState(false)
  const [linkResult, setLinkResult] = useState(null)
  const { data: users, loading, error, reload } = useFetch(() => userService.list(), [])

  if (loading) return <PageLoader />
  if (error) return <ErrorState error={error} onRetry={reload} />

  async function update(u, data, message) {
    try {
      await userService.update(u.id, data)
      toast.success(message)
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function sendLink(u) {
    try {
      const res = await userService.passwordLink(u.id)
      setLinkResult({ ...res, email: u.email, invite: !u.has_password })
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function remove(u) {
    const ok = await confirm({ title: `Supprimer ${u.name} ?`, message: 'Le compte sera définitivement supprimé. Pour simplement bloquer l’accès, préférez « Désactiver ».', danger: true, confirmLabel: 'Supprimer' })
    if (!ok) return
    try {
      await userService.remove(u.id)
      toast.success('Compte supprimé')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <>
      <PageHeader
        title="Utilisateurs"
        description="Gérez les accès à l'application. Il n'y a pas d'inscription publique : seuls les comptes créés ici peuvent se connecter."
        actions={<Button variant="primary" icon={UserPlus} onClick={() => setCreateOpen(true)}>Nouvel utilisateur</Button>}
      />

      <Card className="divide-y divide-slate-100">
        {users.map((u) => {
          const isMe = u.id === me.id
          return (
            <div key={u.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar contact={{ id: u.id, first_name: u.name.split(' ')[0], last_name: u.name.split(' ').slice(1).join(' ') }} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-slate-900">{u.name}</p>
                    {isMe && <Badge tone="slate">Vous</Badge>}
                    {u.role === 'admin' && <Badge tone="indigo" icon={Shield}>Admin</Badge>}
                    {!u.is_active && <Badge tone="rose">Désactivé</Badge>}
                    {u.is_active && !u.has_password && <Badge tone="amber">Invitation en attente</Badge>}
                  </div>
                  <p className="truncate text-sm text-slate-500">{u.email}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500 sm:w-44 sm:text-right" title={u.last_login_at ? dateTime(u.last_login_at) : undefined}>
                {u.last_login_at ? `Connecté ${relativeDay(u.last_login_at).toLowerCase()}` : 'Jamais connecté'}
              </p>
              <div className="flex items-center gap-1 sm:justify-end">
                <div className="w-36">
                  <Select
                    value={u.role}
                    disabled={isMe}
                    onChange={(e) => update(u, { role: e.target.value }, 'Rôle modifié')}
                    options={ROLES.map((r) => ({ value: r.value, label: r.label }))}
                    aria-label="Rôle"
                    className="h-8 text-[13px]"
                  />
                </div>
                <Button size="icon" variant="ghost" icon={KeyRound} onClick={() => sendLink(u)} disabled={!u.is_active} title={u.has_password ? 'Envoyer un lien de réinitialisation' : "Renvoyer l'invitation"} aria-label="Lien de mot de passe" />
                {!isMe && (
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      icon={u.is_active ? UserX : UserCheck}
                      onClick={() => update(u, { is_active: !u.is_active }, u.is_active ? 'Compte désactivé' : 'Compte réactivé')}
                      title={u.is_active ? 'Désactiver (bloque la connexion)' : 'Réactiver'}
                      aria-label={u.is_active ? 'Désactiver' : 'Réactiver'}
                    />
                    <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={() => remove(u)} title="Supprimer" aria-label="Supprimer" />
                  </>
                )}
              </div>
            </div>
          )
        })}
        {users.length === 0 && (
          <div className="flex flex-col items-center py-12 text-sm text-slate-500">
            <UsersIcon className="mb-2 size-6 text-slate-300" /> Aucun utilisateur
          </div>
        )}
      </Card>

      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={reload} />
      <Modal
        open={!!linkResult}
        onClose={() => setLinkResult(null)}
        title={linkResult?.invite ? 'Nouvelle invitation' : 'Lien de réinitialisation'}
        footer={<Button variant="primary" onClick={() => setLinkResult(null)}>Fermer</Button>}
      >
        {linkResult && <LinkBox {...linkResult} />}
      </Modal>
    </>
  )
}
