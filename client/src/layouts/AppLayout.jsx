import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Target, Users, BellRing, FileText, Settings, Menu, X, Sparkles, UserCog, LogOut, UserRound, ChevronsUpDown, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { cn } from '../lib/cn.js'
import { dashboardService } from '../services/index.js'

const sections = [
  {
    title: 'Pilotage',
    links: [
      { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/relances', label: 'Relances', icon: BellRing, badge: 'followUps' },
    ],
  },
  {
    title: 'Commercial',
    links: [
      { to: '/prospection', label: 'Prospection', icon: Target },
      { to: '/clients', label: 'Clients', icon: Users },
      { to: '/devis', label: 'Devis', icon: FileText },
    ],
  },
  {
    title: 'Administration',
    admin: true,
    links: [
      { to: '/utilisateurs', label: 'Utilisateurs', icon: UserCog },
      { to: '/parametres', label: 'Paramètres', icon: Settings },
    ],
  },
]

// Menu du compte en bas de la barre latérale
function UserMenu({ onNavigate }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  async function handleLogout() {
    await logout()
    toast.success('Vous êtes déconnecté')
    navigate('/connexion', { replace: true })
  }

  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div ref={ref} className="relative">
      {open && (
        <div className="animate-pop-in absolute right-0 bottom-full left-0 mb-2 overflow-hidden rounded-xl bg-slate-900 p-1 shadow-xl ring-1 ring-white/10">
          <NavLink
            to="/mon-compte"
            onClick={() => {
              setOpen(false)
              onNavigate?.()
            }}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <UserRound className="size-4" /> Mon compte
          </NavLink>
          <button onClick={handleLogout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10 hover:text-rose-200">
            <LogOut className="size-4" /> Se déconnecter
          </button>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/5"
        aria-expanded={open}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white">{initials}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-sm font-medium text-white">
            {user.name}
            {user.role === 'admin' && <Shield className="size-3 shrink-0 text-indigo-400" />}
          </span>
          <span className="block truncate text-xs text-slate-500">{user.email}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-slate-500" />
      </button>
    </div>
  )
}

function Sidebar({ counts, onNavigate }) {
  const { user } = useAuth()
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-6">
        <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-900/50">
          <Sparkles className="size-4 text-white" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">Gestionnaire</p>
          <p className="text-xs text-slate-500">Clients & prospects</p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3">
        {sections.filter((s) => !s.admin || user.role === 'admin').map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{section.title}</p>
            <div className="space-y-0.5">
              {section.links.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                      isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className={cn('size-4', isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300')} />
                      <span className="flex-1">{label}</span>
                      {badge && counts?.[badge] > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-px text-[11px] font-semibold text-white tabular-nums">
                          {counts[badge]}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/5 p-3">
        <UserMenu onNavigate={onNavigate} />
      </div>
    </div>
  )
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [counts, setCounts] = useState(null)
  const location = useLocation()

  // Compteur de relances (en retard + aujourd'hui), rafraîchi à chaque changement de page
  useEffect(() => {
    dashboardService
      .get()
      .then(({ stats }) => setCounts({ followUps: stats.overdue_follow_ups + stats.today_follow_ups }))
      .catch(() => {})
  }, [location.pathname])

  return (
    <div className="min-h-screen">
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        <Sidebar counts={counts} />
      </aside>

      {/* Mobile */}
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setMobileOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Menu">
          <Menu className="size-5" />
        </button>
        <span className="text-sm font-semibold text-slate-900">Gestionnaire Clients</span>
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="animate-fade-in absolute inset-y-0 left-0 w-64">
            <Sidebar counts={counts} onNavigate={() => setMobileOpen(false)} />
            <button onClick={() => setMobileOpen(false)} className="absolute top-5 -right-10 text-white" aria-label="Fermer">
              <X className="size-6" />
            </button>
          </div>
        </div>
      )}

      <main className="lg:pl-60">
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
