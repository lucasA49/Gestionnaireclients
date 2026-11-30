import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Mail, AlertCircle, ArrowRight } from 'lucide-react'
import AuthLayout from '../../features/auth/AuthLayout.jsx'
import { PasswordInput } from '../../features/auth/PasswordInput.jsx'
import { useAuth } from '../../features/auth/AuthContext.jsx'
import { Field, Input } from '../../components/ui/Form.jsx'
import Button from '../../components/ui/Button.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = await login(email, password)
      // Retour à la page demandée avant la connexion (uniquement un chemin interne)
      const from = location.state?.from
      navigate(typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/', { replace: true })
      return user
    } catch (err) {
      setError(err.message)
      setPassword('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Bon retour 👋"
      description="Connectez-vous pour accéder à votre espace."
      footer={<>Pas de compte ? Demandez un accès à votre administrateur.</>}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div role="alert" className="flex gap-2.5 rounded-lg bg-rose-50 px-3.5 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}
        <Field label="Adresse email">
          <Input
            icon={Mail}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            placeholder="vous@entreprise.fr"
            className="h-10"
            required
            autoFocus
          />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-slate-700">Mot de passe</span>
            <Link to="/mot-de-passe-oublie" state={{ email }} className="text-[13px] font-medium text-indigo-600 hover:text-indigo-500">
              Mot de passe oublié ?
            </Link>
          </div>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••" required />
        </div>
        <Button variant="primary" type="submit" loading={loading} disabled={!email || !password} className="h-10 w-full">
          Se connecter <ArrowRight className="size-4" />
        </Button>
      </form>
    </AuthLayout>
  )
}
