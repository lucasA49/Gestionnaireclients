import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  Search, LayoutDashboard, BellRing, Target, Users, FileText, BarChart3, Package, MessageSquareText, Settings, UserCog,
  History, Plus, FilePlus2, UserPlus, Loader2, CornerDownLeft, UserRound,
} from 'lucide-react'
import { searchService } from '../../services/index.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import { QuoteStatusBadge } from '../contacts/badges.jsx'
import { fullName, money } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

const PAGES = [
  { label: 'Tableau de bord', to: '/', icon: LayoutDashboard, keywords: 'accueil dashboard' },
  { label: 'Relances', to: '/relances', icon: BellRing, keywords: 'agenda rappel' },
  { label: 'Prospection', to: '/prospection', icon: Target, keywords: 'prospects pipeline leads' },
  { label: 'Clients', to: '/clients', icon: Users, keywords: 'contrats' },
  { label: 'Devis', to: '/devis', icon: FileText, keywords: 'propositions' },
  { label: 'Statistiques', to: '/statistiques', icon: BarChart3, keywords: 'chiffre affaires conversion' },
  { label: 'Catalogue', to: '/catalogue', icon: Package, keywords: 'prestations tarifs prix' },
  { label: 'Modèles de messages', to: '/modeles', icon: MessageSquareText, keywords: 'templates relance email' },
  { label: 'Mon compte', to: '/mon-compte', icon: UserRound, keywords: 'profil mot de passe thème sombre notifications' },
  { label: 'Utilisateurs', to: '/utilisateurs', icon: UserCog, admin: true, keywords: 'équipe comptes' },
  { label: "Journal d'activité", to: '/activite', icon: History, admin: true, keywords: 'historique audit' },
  { label: 'Paramètres', to: '/parametres', icon: Settings, admin: true, keywords: 'entreprise sauvegardes alertes' },
]
const ACTIONS = [
  { label: 'Nouveau prospect', to: '/prospection?new=1', icon: Plus, keywords: 'ajouter créer lead' },
  { label: 'Nouveau client', to: '/clients?new=1', icon: UserPlus, keywords: 'ajouter créer' },
  { label: 'Nouveau devis', to: '/devis/nouveau', icon: FilePlus2, keywords: 'créer proposition' },
]

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Palette de recherche : Ctrl+K / ⌘K, ou le bouton « Rechercher » */
export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [results, setResults] = useState({ contacts: [], quotes: [] })
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setQ('')
    setResults({ contacts: [], quotes: [] })
    setActive(0)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setTimeout(() => inputRef.current?.focus(), 10)
    return () => {
      document.body.style.overflow = overflow
    }
  }, [open])

  // Recherche serveur (contacts, devis) avec un léger délai pendant la frappe
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) {
      setResults({ contacts: [], quotes: [] })
      setLoading(false)
      return
    }
    setLoading(true)
    let cancelled = false
    const t = setTimeout(() => {
      searchService
        .search(term)
        .then((r) => !cancelled && setResults(r))
        .catch(() => !cancelled && setResults({ contacts: [], quotes: [] }))
        .finally(() => !cancelled && setLoading(false))
    }, 180)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q])

  const groups = useMemo(() => {
    const term = norm(q.trim())
    const match = (item) => !term || norm(`${item.label} ${item.keywords ?? ''}`).includes(term)
    const pages = PAGES.filter((p) => (!p.admin || user?.role === 'admin') && match(p))
    const actions = ACTIONS.filter(match)
    const out = []
    if (results.contacts.length) {
      out.push({
        title: 'Contacts',
        items: results.contacts.map((c) => ({
          key: `c-${c.id}`,
          to: `/contacts/${c.id}`,
          render: () => (
            <>
              <Avatar contact={c} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-900">{fullName(c)}</span>
                <span className="block truncate text-xs text-slate-500">{[c.company, c.email, c.city].filter(Boolean).join(' · ') || '—'}</span>
              </span>
              <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-medium', c.kind === 'client' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700')}>
                {c.kind === 'client' ? 'Client' : 'Prospect'}
              </span>
            </>
          ),
        })),
      })
    }
    if (results.quotes.length) {
      out.push({
        title: 'Devis',
        items: results.quotes.map((d) => ({
          key: `q-${d.id}`,
          to: `/devis/${d.id}`,
          render: () => (
            <>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50"><FileText className="size-4 text-indigo-500" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-900">{d.number} {d.title ? `· ${d.title}` : ''}</span>
                <span className="block truncate text-xs text-slate-500">{d.company || fullName(d)} · {money(d.total_ttc)}</span>
              </span>
              <QuoteStatusBadge status={d.status} />
            </>
          ),
        })),
      })
    }
    const simple = (list) =>
      list.map((p) => ({
        key: p.to,
        to: p.to,
        render: () => (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100"><p.icon className="size-4 text-slate-500" /></span>
            <span className="flex-1 font-medium text-slate-800">{p.label}</span>
          </>
        ),
      }))
    if (actions.length) out.push({ title: 'Actions rapides', items: simple(actions) })
    if (pages.length) out.push({ title: 'Aller à', items: simple(pages) })
    return out
  }, [q, results, user])

  const flat = groups.flatMap((g) => g.items)
  useEffect(() => setActive(0), [q, results])

  // Garde l'élément actif visible pendant la navigation au clavier
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function go(item) {
    if (!item) return
    onClose()
    navigate(item.to)
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, flat.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(flat[active])
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  if (!open) return null
  let index = -1

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Recherche">
      <div className="animate-fade-in absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="pointer-events-none absolute inset-0 flex items-start justify-center px-3 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[12vh]">
        <div className="animate-pop-in pointer-events-auto flex max-h-[80dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl ring-1 ring-slate-200">
          <div className="flex items-center gap-3 border-b border-slate-100 px-4">
            {loading ? <Loader2 className="size-5 shrink-0 animate-spin text-indigo-500" /> : <Search className="size-5 shrink-0 text-slate-400" />}
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Rechercher un contact, un devis, une page…"
              className="h-14 min-w-0 flex-1 bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
              autoComplete="off"
              spellCheck={false}
              aria-activedescendant={flat[active]?.key}
            />
            <button onClick={onClose} className="rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-400 ring-1 ring-slate-200 hover:text-slate-600">
              Échap
            </button>
          </div>
          <div ref={listRef} className="flex-1 overflow-y-auto overscroll-contain p-2">
            {groups.length === 0 && (
              <p className="px-3 py-10 text-center text-sm text-slate-500">{loading ? 'Recherche…' : `Aucun résultat pour « ${q} »`}</p>
            )}
            {groups.map((g) => (
              <div key={g.title} className="mb-1">
                <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{g.title}</p>
                {g.items.map((item) => {
                  index += 1
                  const i = index
                  return (
                    <button
                      key={item.key}
                      id={item.key}
                      data-active={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item)}
                      className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm', i === active ? 'bg-slate-100' : '')}
                    >
                      {item.render()}
                      {i === active && <CornerDownLeft className="hidden size-3.5 shrink-0 text-slate-400 sm:block" />}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="hidden items-center gap-4 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 sm:flex">
            <span><kbd className="font-sans">↑↓</kbd> naviguer</span>
            <span><kbd className="font-sans">↵</kbd> ouvrir</span>
            <span className="ml-auto">Astuce : <kbd className="font-sans">Ctrl K</kbd> depuis n'importe quelle page</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
