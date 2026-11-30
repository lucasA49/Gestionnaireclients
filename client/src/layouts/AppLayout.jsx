import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Target, Users, BellRing, FileText, Settings, Menu, X, Sparkles } from 'lucide-react'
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
]

function Sidebar({ counts, onNavigate }) {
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
        {sections.map((section) => (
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
        <NavLink
          to="/parametres"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
              isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
            )
          }
        >
          <Settings className="size-4" />
          Paramètres
        </NavLink>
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
