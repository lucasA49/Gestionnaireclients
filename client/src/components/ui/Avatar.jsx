import { cn } from '../../lib/cn.js'
import { initials } from '../../lib/format.js'

const PALETTE = [
  'from-indigo-500 to-violet-500',
  'from-sky-500 to-indigo-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-fuchsia-500',
  'from-teal-500 to-cyan-500',
]

function hash(str = '') {
  let h = 0
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) | 0
  return Math.abs(h)
}

export default function Avatar({ contact, size = 'md', className }) {
  const sizes = { sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-14 text-lg' }
  const color = PALETTE[hash(contact?.id ?? contact?.last_name) % PALETTE.length]
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white ring-2 ring-surface',
        color,
        sizes[size],
        className,
      )}
    >
      {initials(contact) || '?'}
    </div>
  )
}
