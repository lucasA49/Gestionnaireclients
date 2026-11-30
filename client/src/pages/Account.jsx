import { useState } from 'react'
import { toast } from 'sonner'
import { UserRound, KeyRound, ShieldCheck, Save } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card, CardHeader } from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import { Field, Input } from '../components/ui/Form.jsx'
import { PasswordInput, PasswordStrength } from '../features/auth/PasswordInput.jsx'
import { isPasswordValid } from '../features/auth/password.js'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { authService } from '../services/index.js'

export default function Account() {
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [savingName, setSavingName] = useState(false)
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' })
  const [savingPwd, setSavingPwd] = useState(false)

  async function saveName(e) {
    e.preventDefault()
    setSavingName(true)
    try {
      setUser(await authService.updateMe({ name }))
      toast.success('Profil mis à jour')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSavingName(false)
    }
  }

  async function savePassword(e) {
    e.preventDefault()
    setSavingPwd(true)
    try {
      await authService.changePassword(pwd.current, pwd.next)
      setPwd({ current: '', next: '', confirm: '' })
      toast.success('Mot de passe modifié. Vos autres appareils ont été déconnectés.')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSavingPwd(false)
    }
  }

  const pwdValid = pwd.current && isPasswordValid(pwd.next) && pwd.next === pwd.confirm

  return (
    <>
      <PageHeader title="Mon compte" description="Vos informations personnelles et votre sécurité" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader icon={UserRound} title="Profil" action={<Badge tone={user.role === 'admin' ? 'indigo' : 'slate'}>{user.role === 'admin' ? 'Administrateur' : 'Utilisateur'}</Badge>} />
          <form onSubmit={saveName} className="space-y-4 p-5">
            <Field label="Nom complet">
              <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} />
            </Field>
            <Field label="Email" hint="Pour modifier votre email, contactez un administrateur.">
              <Input value={user.email} disabled />
            </Field>
            <div className="flex justify-end">
              <Button variant="primary" type="submit" icon={Save} loading={savingName} disabled={!name.trim() || name === user.name}>Enregistrer</Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader icon={KeyRound} title="Mot de passe" />
          <form onSubmit={savePassword} className="space-y-4 p-5">
            <input type="email" name="username" value={user.email} autoComplete="username" readOnly hidden />
            <Field label="Mot de passe actuel">
              <PasswordInput value={pwd.current} onChange={(e) => setPwd((p) => ({ ...p, current: e.target.value }))} autoComplete="current-password" />
            </Field>
            <Field label="Nouveau mot de passe">
              <PasswordInput value={pwd.next} onChange={(e) => setPwd((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" />
            </Field>
            <PasswordStrength password={pwd.next} />
            <Field label="Confirmation">
              <PasswordInput value={pwd.confirm} onChange={(e) => setPwd((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" />
              {pwd.confirm && pwd.next !== pwd.confirm && <span className="mt-1 block text-xs text-rose-600">Les mots de passe ne correspondent pas</span>}
            </Field>
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="size-3.5" /> Vos autres sessions seront déconnectées
              </p>
              <Button variant="primary" type="submit" loading={savingPwd} disabled={!pwdValid}>Changer le mot de passe</Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  )
}
