import { Tag } from 'lucide-react'
import Badge from '../../components/ui/Badge.jsx'

export function TagBadge({ tag, className }) {
  return (
    <Badge tone={tag.color} icon={Tag} className={className}>
      {tag.name}
    </Badge>
  )
}

/** Liste compacte d'étiquettes (max : au-delà, « +n ») */
export function TagList({ tags, max = 3, className }) {
  if (!tags?.length) return null
  return (
    <span className={className ?? 'inline-flex flex-wrap gap-1'}>
      {tags.slice(0, max).map((t) => <TagBadge key={t.id} tag={t} />)}
      {tags.length > max && <span className="self-center text-[11px] text-slate-500">+{tags.length - max}</span>}
    </span>
  )
}
