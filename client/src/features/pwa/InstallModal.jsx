import { toast } from 'sonner'
import { Share, SquarePlus, MoreVertical, Download, CheckCircle2, Smartphone } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { useInstall } from '../../lib/pwa.js'

function Step({ n, children }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">{n}</span>
      <span className="pt-0.5 text-sm text-slate-700">{children}</span>
    </li>
  )
}

/** Installer l'application sur l'écran d'accueil (PWA) */
export default function InstallModal({ open, onClose }) {
  const install = useInstall()

  async function handleInstall() {
    if (await install.install()) {
      toast.success('Application installée')
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={onClose} size="sm" title="Installer l'application" description="Une icône sur votre écran d'accueil, en plein écran, comme une vraie application.">
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
          <img src="/icons/icon-192.png" alt="" className="size-12 rounded-xl" />
          <div>
            <p className="text-sm font-semibold text-slate-900">Gestionnaire Clients</p>
            <p className="text-xs text-slate-500">Vos données restent sur votre serveur</p>
          </div>
        </div>

        {install.installed ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> L'application est déjà installée sur cet appareil.</p>
        ) : install.canPrompt ? (
          <Button variant="primary" icon={Download} onClick={handleInstall} className="w-full">Installer maintenant</Button>
        ) : install.ios ? (
          <ol className="space-y-3">
            <Step n={1}>Ouvrez ce site dans <strong>Safari</strong></Step>
            <Step n={2}>Touchez <Share className="inline size-4 align-text-bottom text-indigo-600" /> <strong>Partager</strong> en bas de l'écran</Step>
            <Step n={3}>Choisissez <SquarePlus className="inline size-4 align-text-bottom text-indigo-600" /> <strong>Sur l'écran d'accueil</strong>, puis <strong>Ajouter</strong></Step>
          </ol>
        ) : (
          <ol className="space-y-3">
            <Step n={1}><strong>Android (Chrome)</strong> : menu <MoreVertical className="inline size-4 align-text-bottom" /> → <strong>Installer l'application</strong> (ou « Ajouter à l'écran d'accueil »)</Step>
            <Step n={2}><strong>Ordinateur (Chrome, Edge)</strong> : icône <Download className="inline size-4 align-text-bottom" /> à droite de la barre d'adresse</Step>
            <Step n={3}><strong>iPhone</strong> : Safari → Partager → Sur l'écran d'accueil</Step>
          </ol>
        )}
        <p className="flex items-start gap-2 text-xs text-slate-500">
          <Smartphone className="mt-px size-3.5 shrink-0" /> L'installation est disponible une fois le site en ligne (https). Aucune donnée n'est gardée hors connexion sur le téléphone.
        </p>
      </div>
    </Modal>
  )
}
