import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertCircle, ArrowLeft, LinkIcon } from 'lucide-react'
import AuthLayout from '../../features/auth/AuthLayout.jsx'
import { PasswordInput, PasswordStrength } from '../../features/auth/PasswordInput.jsx'
import { isPasswordValid } from '../../features/auth/password.js'
import { useAuth } from '../../features/auth/AuthContext.jsx'
import { Field } from '../../components/ui/Form.jsx'
import Button from '../../components/ui/Button.jsx'
import { PageLoader } from '../../components/ui/States.jsx'
import { authService } from '../../services/index.js'

/** Sert à la fois pour une invitation (premier mot de passe) et pour un mot de passe oublié */
export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const [info, setInfo] = useState(null) // { email, name, kind }
  const [checkError, setCheckError] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Le jeton est retiré de l'URL (historique, captures d'écran…)
    window.history.replaceState(null, '', window.location.pathname)
    if (!token) {
      setCheckError('Lien incomplet.')
      return
    }
    authService.checkToken(token).then(setInfo).catch((err) => setCheckError(err.message))
  }, [token])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password !== confirm) return setError('Les deux mots de passe ne correspondent pas')
    setLoading(true)
    try {
      const user = await authService.resetPassword(token, password)
      setUser(user)
      toast.success(info.kind === 'invite' ? `Bienvenue ${user.name} !` : 'Mot de passe modifié')
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const back = (
    <Link to="/connexion" className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900">
      <ArrowLeft className="size-4" /> Retour à la connexion
    </Link>
  )

  if (checkError) {
    return (
      <AuthLayout title="Lien expiré" footer={back}>
        <div className="rounded-xl bg-amber-50 p-5 text-sm text-amber-900 ring-1 ring-amber-100">
          <LinkIcon className="size-7 text-amber-600" />
          <p className="mt-3">{checkError}</p>
          <p className="mt-1 text-amber-800/80">Les liens sont à usage unique et expirent après un certain délai.</p>
        </div>
        <Button variant="primary" to="/mot-de-passe-oublie" className="mt-5 h-10 w-full">Demander un nouveau lien</Button>
      </AuthLayout>
    )
  }
  if (!info) return <PageLoader />

  const isInvite = info.kind === 'invite'
  const canSubmit = isPasswordValid(password) && password === confirm

  return (
    <AuthLayout
      title={isInvite ? `Bienvenue ${info.name.split(' ')[0]} !` : 'Nouveau mot de passe'}
      description={isInvite ? `Créez votre mot de passe pour activer le compte ${info.email}.` : `Choisissez un nouveau mot de passe pour ${info.email}.`}
      footer={back}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Aide les gestionnaires de mots de passe à associer le bon compte */}
        <input type="email" name="username" value={info.email} autoComplete="username" readOnly hidden />
        {error && (
          <div role="alert" className="flex gap-2.5 rounded-lg bg-rose-50 px-3.5 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}
        <Field label="Mot de passe">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus required />
        </Field>
        <PasswordStrength password={password} />
        <Field label="Confirmation">
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          {confirm && password !== confirm && <span className="mt-1 block text-xs text-rose-600">Les mots de passe ne correspondent pas</span>}
        </Field>
        <Button variant="primary" type="submit" loading={loading} disabled={!canSubmit} className="h-10 w-full">
          {isInvite ? 'Activer mon compte' : 'Enregistrer le mot de passe'}
        </Button>
      </form>
    </AuthLayout>
  )
}
