import { Sparkles, ShieldCheck, Target, FileText, BellRing } from 'lucide-react'

const FEATURES = [
  { icon: Target, text: 'Pipeline de prospection et suivi des relances' },
  { icon: FileText, text: 'Devis professionnels en PDF en quelques clics' },
  { icon: BellRing, text: 'Contrats et échéances sous contrôle' },
]

// Mise en page des écrans d'authentification : visuel à gauche, formulaire à droite
export default function AuthLayout({ title, description, children, footer }) {
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="theme-fixed relative hidden w-[44%] max-w-xl overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -top-32 -left-32 size-96 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 size-80 rounded-full bg-violet-600/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}
        />

        <div className="relative flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-900/50">
            <Sparkles className="size-5 text-white" />
          </div>
          <div>
            <p className="font-semibold text-white">Gestionnaire</p>
            <p className="text-xs text-slate-400">Clients & prospects</p>
          </div>
        </div>

        <div className="relative">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight text-white">
            Pilotez votre activité commerciale,
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent"> du premier contact à la signature.</span>
          </h2>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="flex size-8 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10">
                  <Icon className="size-4 text-indigo-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="size-4" /> Connexion chiffrée · session sécurisée · accès réservé
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600">
              <Sparkles className="size-4 text-white" />
            </div>
            <p className="font-semibold text-slate-900">Gestionnaire Clients</p>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {description && <p className="mt-2 text-sm text-slate-500">{description}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
