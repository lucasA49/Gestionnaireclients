import { Flame, Snowflake, Thermometer, Phone, Mail, Network, MessageSquare, CalendarClock, Video, StickyNote, AlertTriangle, Clock, RefreshCw } from 'lucide-react'
import Badge from '../../components/ui/Badge.jsx'
import { STAGE_MAP, TEMPERATURES, CLIENT_STATUS, QUOTE_STATUS, OUTCOMES, CHANNELS } from '../../lib/constants.js'
import { daysFromToday, relativeDay, date } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

export function StageBadge({ stage }) {
  const s = STAGE_MAP[stage]
  if (!s) return null
  return <Badge tone={s.tone} dot>{s.label}</Badge>
}

const TEMP_ICONS = { froid: Snowflake, tiede: Thermometer, chaud: Flame }
export function TemperatureBadge({ value }) {
  const t = TEMPERATURES[value]
  if (!t) return null
  return <Badge tone={t.tone} icon={TEMP_ICONS[value]}>{t.label}</Badge>
}
export const temperatureOptions = Object.entries(TEMPERATURES).map(([value, t]) => ({
  value,
  label: t.label,
  icon: TEMP_ICONS[value],
  clearable: false,
}))

export function ClientStatusBadge({ status }) {
  const s = CLIENT_STATUS[status]
  if (!s) return null
  return <Badge tone={s.tone} dot>{s.label}</Badge>
}

export function QuoteStatusBadge({ status }) {
  const s = QUOTE_STATUS[status]
  if (!s) return null
  return <Badge tone={s.tone} dot>{s.label}</Badge>
}

export function OutcomeBadge({ outcome }) {
  const o = OUTCOMES[outcome]
  if (!o) return null
  return <Badge tone={o.tone}>{o.label}</Badge>
}

export const CHANNEL_ICONS = {
  appel: Phone,
  email: Mail,
  linkedin: Network,
  sms: MessageSquare,
  rendez_vous: CalendarClock,
  visio: Video,
  autre: StickyNote,
}
export const channelOptions = Object.entries(CHANNELS).map(([value, label]) => ({
  value,
  label,
  icon: CHANNEL_ICONS[value],
  clearable: false,
}))

export function ChannelIcon({ channel, className }) {
  const Icon = CHANNEL_ICONS[channel] ?? StickyNote
  return <Icon className={className} />
}

// Prochaine relance : rouge si en retard, orange si aujourd'hui
export function FollowUpBadge({ value, compact }) {
  if (!value) return compact ? <span className="text-slate-300">—</span> : <Badge tone="slate">Aucune relance prévue</Badge>
  const d = daysFromToday(value)
  const tone = d < 0 ? 'rose' : d === 0 ? 'amber' : 'slate'
  const Icon = d < 0 ? AlertTriangle : Clock
  return (
    <Badge tone={tone} icon={Icon}>
      {d < 0 ? `En retard · ${relativeDay(value).toLowerCase()}` : relativeDay(value)}
    </Badge>
  )
}

// Fin de contrat : rouge si dépassée, orange sous 60 jours
export function ContractEndBadge({ value, autoRenew }) {
  if (!value) return <span className="text-slate-300">—</span>
  const d = daysFromToday(value)
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          'text-sm tabular-nums',
          d < 0 ? 'font-medium text-rose-600' : d <= 60 ? 'font-medium text-amber-600' : 'text-slate-700',
        )}
      >
        {date(value)}
      </span>
      {autoRenew && <RefreshCw className="size-3 text-slate-400" title="Reconduction tacite" />}
      {d < 0 && <Badge tone="rose">Échu</Badge>}
      {d >= 0 && d <= 60 && <Badge tone="amber">{d === 0 ? "Aujourd'hui" : `J-${d}`}</Badge>}
    </span>
  )
}
