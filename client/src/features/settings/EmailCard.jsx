import { useState } from 'react'
import { toast } from 'sonner'
import { Mail, CheckCircle2, Send, AlertTriangle } from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card.jsx'
import Button from '../../components/ui/Button.jsx'
import { settingsService } from '../../services/index.js'

const Code = ({ children }) => <code className="rounded bg-slate-100 px-1 text-xs text-slate-700">{children}</code>

// Statut de l'envoi d'emails + test de la configuration SMTP (Brevo)
export default function EmailCard({ configured }) {
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState(null) // { ok, message }

  async function test() {
    setTesting(true)
    setResult(null)
    try {
      const { message } = await settingsService.testEmail()
      setResult({ ok: true, message })
      toast.success(message)
    } catch (err) {
      setResult({ ok: false, message: err.message })
    } finally {
      setTesting(false)
    }
  }

  return (
    <Card>
      <CardHeader
        icon={Mail}
        title="Envoi des emails"
        description="Invitations, mot de passe oublié et devis"
        action={configured && <Button size="sm" icon={Send} loading={testing} onClick={test}>Envoyer un test</Button>}
      />
      <div className="space-y-3 p-5 text-sm">
        {configured ? (
          <p className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="size-4" /> Configuré. Vérifiez avec « Envoyer un test » : vous recevrez un email.
          </p>
        ) : (
          <>
            <p className="text-slate-600">Non configuré. Pour activer l'envoi avec <strong>Brevo</strong> :</p>
            <ol className="list-decimal space-y-1.5 pl-5 text-slate-600">
              <li>Créez un compte gratuit sur brevo.com (300 emails / jour).</li>
              <li>Menu <strong>Expéditeurs, domaines et IP dédiées</strong> : ajoutez et validez votre adresse d'envoi (idéalement celle de votre domaine).</li>
              <li>Menu <strong>SMTP & API</strong> → onglet SMTP : notez l'identifiant et générez une clé SMTP.</li>
              <li>
                Dans <Code>server/.env</Code>, renseignez <Code>SMTP_USER</Code>, <Code>SMTP_PASS</Code> (la clé) et <Code>SMTP_FROM</Code>, puis redémarrez l'API.
              </li>
            </ol>
            <p className="text-slate-500">En attendant : liens d'invitation à copier, PDF des devis à télécharger.</p>
          </>
        )}
        {result && (
          <p className={`flex items-start gap-2 rounded-lg px-3 py-2 ${result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
            {result.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
            {result.message}
          </p>
        )}
      </div>
    </Card>
  )
}
