import { useState } from 'react'
import { Eye, EyeOff, Check, Lock } from 'lucide-react'
import { RULES, passwordScore } from './password.js'
import { cn } from '../../lib/cn.js'

const base =
  'block h-10 w-full rounded-lg border-0 bg-surface pr-10 pl-10 text-base sm:text-sm text-slate-900 shadow-xs ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-indigo-500 focus:outline-none'

export function PasswordInput({ value, onChange, autoComplete = 'current-password', ...props }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <input type={visible ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} maxLength={128} className={base} {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-700"
        aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

const LEVELS = [
  { label: 'Trop faible', color: 'bg-rose-500', text: 'text-rose-600' },
  { label: 'Faible', color: 'bg-orange-500', text: 'text-orange-600' },
  { label: 'Correct', color: 'bg-amber-500', text: 'text-amber-600' },
  { label: 'Fort', color: 'bg-emerald-500', text: 'text-emerald-600' },
  { label: 'Très fort', color: 'bg-emerald-600', text: 'text-emerald-700' },
]

// Jauge de robustesse + règles cochées en direct
export function PasswordStrength({ password }) {
  const score = passwordScore(password)
  const level = LEVELS[score]
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors', password && i < Math.max(score, 1) ? level.color : 'bg-slate-200')} />
          ))}
        </div>
        {password && <span className={cn('w-16 text-right text-xs font-medium', level.text)}>{level.label}</span>}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
        {RULES.map((r) => {
          const ok = r.test(password)
          return (
            <li key={r.id} className={cn('flex items-center gap-1.5 text-xs transition-colors', ok ? 'text-emerald-700' : 'text-slate-400')}>
              <Check className={cn('size-3.5', ok ? 'opacity-100' : 'opacity-30')} />
              {r.label}
            </li>
          )
        })}
      </ul>
      <p className="text-[11px] text-slate-400">Au moins 3 types de caractères parmi minuscules, majuscules, chiffres et symboles.</p>
    </div>
  )
}
