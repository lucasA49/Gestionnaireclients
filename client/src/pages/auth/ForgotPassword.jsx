import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Mail, ArrowLeft, MailCheck, AlertCircle } from 'lucide-react'
import AuthLayout from '../../features/auth/AuthLayout.jsx'
import { Field, Input } from '../../components/ui/Form.jsx'
import Button from '../../components/ui/Button.jsx'
import { authService } from '../../services/index.js'

export default function ForgotPassword() {
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await authService.forgotPassword(email)
      setSent(true)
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

  if (sent) {
    return (
      <AuthLayout title="Vérifiez vos emails" footer={back}>
        <div className="rounded-xl bg-emerald-50 p-5 ring-1 ring-emerald-100">
          <MailCheck className="size-8 text-emerald-600" />
          <p className="mt-3 text-sm text-emerald-900">
            Si un compte existe pour <strong className="break-all">{email}</strong>, vous allez recevoir un lien pour choisir un nouveau
            mot de passe.
          </p>
          <p className="mt-2 text-xs text-emerald-800/80">Le lien est valable 1 heure et ne peut être utilisé qu'une seule fois. Pensez à vérifier vos spams.</p>
        </div>
        <Button className="mt-5 w-full" onClick={() => setSent(false)}>Renvoyer un lien</Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Mot de passe oublié ?" description="Indiquez votre adresse email : nous vous enverrons un lien pour le réinitialiser." footer={back}>
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div role="alert" className="flex gap-2.5 rounded-lg bg-rose-50 px-3.5 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}
        <Field label="Adresse email">
          <Input icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="vous@entreprise.fr" className="h-10" required autoFocus />
        </Field>
        <Button variant="primary" type="submit" loading={loading} disabled={!email} className="h-10 w-full">
          Envoyer le lien
        </Button>
      </form>
    </AuthLayout>
  )
}
