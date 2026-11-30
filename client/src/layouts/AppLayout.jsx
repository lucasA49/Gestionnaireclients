import { Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Target, Users, BellRing, FileText, Settings, Menu, X, Sparkles, UserCog, LogOut, UserRound, ChevronsUpDown,
  Shield, Search, BarChart3, Package, MessageSquareText, History, Sun, Moon, Monitor, Download,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../features/auth/AuthContext.jsx'
import CommandPalette from '../features/search/CommandPalette.jsx'
import InstallModal from '../features/pwa/InstallModal.jsx'
import { useTheme } from '../lib/theme.js'
import { useInstall } from '../lib/pwa.js'
import { cn } from '../lib/cn.js'
import { PageLoader } from '../components/ui/States.jsx'
import { dashboardService } from '../services/index.js'

const sections = [
  {
    title: 'Pilotage',
    links: [
      { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/relances', label: 'Relances', icon: BellRing, badge: 'followUps' },
      { to: '/statistiques', label: 'Statistiques', icon: BarChart3 },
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
    title: 'Outils',
    links: [
      { to: '/catalogue', label: 'Catalogue', icon: Package },
      { to: '/modeles', label: 'Modèles de messages', icon: MessageSquareText },
    ],
  },
  {
    title: 'Administration',
    admin: true,
    links: [
      { to: '/utilisateurs', label: 'Utilisateurs', icon: UserCog },
      { to: '/activite', label: "Journal d'activité", icon: History },
      { to: '/parametres', label: 'Paramètres', icon: Settings },
    ],
  },
]

const THEMES = [
  { value: 'light', label: 'Clair', icon: Sun },
  { value: 'dark', label: 'Sombre', icon: Moon },
  { value: 'system', label: 'Auto', icon: Monitor },
]

// Choix du thème en trois boutons (clair / sombre / comme l'appareil)
export function ThemeSwitch({ className, dark }) {
  const { theme, setTheme } = useTheme()
  return (
    <div className={cn('grid grid-cols-3 gap-1 rounded-lg p-1', dark ? 'bg-white/5' : 'bg-slate-100', className)} role="radiogroup" aria-label="Thème">
      {THEMES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          onClick={() => setTheme(value)}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition',
            dark
              ? theme === value ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
              : theme === value ? 'bg-surface text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800',
          )}
        >
          <Icon className="size-3.5" /> {label}
        </button>
      ))}
    </div>
  )
}

// Menu du compte en bas de la barre latérale
function UserMenu({ onNavigate, onInstall }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const install = useInstall()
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
          <div className="px-2 pt-1.5 pb-2">
            <p className="mb-1.5 px-1 text-[11px] font-medium text-slate-500">Apparence</p>
            <ThemeSwitch dark />
          </div>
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
          {!install.installed && (
            <button
              onClick={() => {
                setOpen(false)
                onInstall()
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              <Download className="size-4" /> Installer l'application
            </button>
          )}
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

const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform)

function Sidebar({ counts, onNavigate, onSearch, onInstall }) {
  const { user } = useAuth()
  return (
    <div className="theme-fixed flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-900/50">
          <Sparkles className="size-4 text-white" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">Gestionnaire</p>
          <p className="text-xs text-slate-500">Clients & prospects</p>
        </div>
      </div>

      <div className="px-3 pb-4">
        <button
          onClick={onSearch}
          className="flex w-full items-center gap-2.5 rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-slate-200"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Rechercher…</span>
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-sans text-[10px] text-slate-400">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3">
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
        <UserMenu onNavigate={onNavigate} onInstall={onInstall} />
      </div>
    </div>
  )
}

// Onglets du bas (mobile) : les 5 écrans du quotidien, accessibles d'un pouce
const TABS = [
  { to: '/', label: 'Accueil', icon: LayoutDashboard, end: true },
  { to: '/relances', label: 'Relances', icon: BellRing, badge: 'followUps' },
  { to: '/prospection', label: 'Prospects', icon: Target },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/devis', label: 'Devis', icon: FileText },
]

function BottomNav({ counts }) {
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition active:scale-95',
                isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition', isActive && 'bg-indigo-50')}>
                  <Icon className="size-5" />
                </span>
                {label}
                {badge && counts?.[badge] > 0 && (
                  <span className="absolute top-1 left-1/2 ml-2 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] leading-4 font-semibold text-white tabular-nums">
                    {counts[badge]}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)
  const [counts, setCounts] = useState(null)
  const location = useLocation()
  // L'éditeur de devis a sa propre barre d'actions en bas d'écran
  const hideBottomNav = /^\/devis\/.+/.test(location.pathname)

  // Compteur de relances (en retard + aujourd'hui), rafraîchi à chaque changement de page
  useEffect(() => {
    dashboardService
      .get()
      .then(({ stats }) => setCounts({ followUps: stats.overdue_follow_ups + stats.today_follow_ups }))
      .catch(() => {})
  }, [location.pathname])

  // Ctrl+K / ⌘K : recherche globale, depuis n'importe quelle page
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Menu mobile : fermé à chaque changement de page, défilement de la page bloqué quand il est ouvert
  useEffect(() => setMobileOpen(false), [location.pathname])
  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileOpen])

  const openSearch = () => {
    setMobileOpen(false)
    setSearchOpen(true)
  }
  const openInstall = () => {
    setMobileOpen(false)
    setInstallOpen(true)
  }

  return (
    <div className="min-h-dvh">
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        <Sidebar counts={counts} onSearch={openSearch} onInstall={openInstall} />
      </aside>

      {/* Mobile : barre du haut */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-surface/90 px-3 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
        <button onClick={() => setMobileOpen(true)} className="-ml-1 flex size-11 items-center justify-center rounded-lg text-slate-600 active:bg-slate-100" aria-label="Menu">
          <Menu className="size-5" />
        </button>
        <span className="flex flex-1 items-center gap-2 py-3 text-sm font-semibold text-slate-900">
          <span className="flex size-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-violet-600">
            <Sparkles className="size-3.5 text-white" />
          </span>
          Gestionnaire Clients
        </span>
        <button onClick={openSearch} className="-mr-1 flex size-11 items-center justify-center rounded-lg text-slate-600 active:bg-slate-100" aria-label="Rechercher">
          <Search className="size-5" />
        </button>
      </header>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="animate-slide-in-left absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-slate-950 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl">
            <Sidebar counts={counts} onNavigate={() => setMobileOpen(false)} onSearch={openSearch} onInstall={openInstall} />
            <button onClick={() => setMobileOpen(false)} className="absolute top-[max(1rem,env(safe-area-inset-top))] right-3 flex size-10 items-center justify-center rounded-lg text-slate-400 active:bg-white/10" aria-label="Fermer le menu">
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}

      <main className="lg:pl-60">
        <div className={cn('mx-auto max-w-[1400px] px-4 pt-5 sm:px-6 lg:px-10 lg:py-8', hideBottomNav ? 'pb-28 lg:pb-8' : 'pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8')}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {!hideBottomNav && <BottomNav counts={counts} />}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  )
}
