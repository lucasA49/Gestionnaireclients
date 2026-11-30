import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Building2 } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'
import { TemperatureBadge, FollowUpBadge } from './badges.jsx'
import { contactService } from '../../services/index.js'
import { STAGES } from '../../lib/constants.js'
import { moneyShort, fullName } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

// Pipeline en colonnes : glisser-déposer une carte pour changer l'étape
export default function ProspectKanban({ prospects, onChange }) {
  const [dragId, setDragId] = useState(null)
  const [overStage, setOverStage] = useState(null)

  async function moveTo(stage) {
    const prospect = prospects.find((p) => p.id === dragId)
    setDragId(null)
    setOverStage(null)
    if (!prospect || prospect.pipeline_stage === stage) return
    onChange((list) => list.map((p) => (p.id === prospect.id ? { ...p, pipeline_stage: stage } : p)))
    try {
      await contactService.update(prospect.id, { pipeline_stage: stage })
    } catch (err) {
      toast.error(err.message)
      onChange((list) => list.map((p) => (p.id === prospect.id ? prospect : p)))
    }
  }

  return (
    <div className="scrollbar-thin -mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <div className="flex min-w-max gap-4">
        {STAGES.map((stage) => {
          const items = prospects.filter((p) => p.pipeline_stage === stage.value)
          const total = items.reduce((s, p) => s + (p.estimated_value || 0), 0)
          return (
            <div
              key={stage.value}
              onDragOver={(e) => {
                e.preventDefault()
                setOverStage(stage.value)
              }}
              onDragLeave={() => setOverStage((s) => (s === stage.value ? null : s))}
              onDrop={() => moveTo(stage.value)}
              className={cn(
                'flex w-72 flex-col rounded-xl bg-slate-100/70 ring-1 ring-slate-200/60 transition',
                overStage === stage.value && 'bg-indigo-50 ring-2 ring-indigo-300',
              )}
            >
              <div className="flex items-center justify-between px-3.5 pt-3 pb-2">
                <div className="flex items-center gap-2">
                  <span className={cn('size-2 rounded-full', stage.dot)} />
                  <span className="text-[13px] font-semibold text-slate-800">{stage.label}</span>
                  <span className="rounded-md bg-white px-1.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200 tabular-nums">{items.length}</span>
                </div>
                <span className="text-xs font-medium text-slate-500 tabular-nums">{moneyShort(total)}</span>
              </div>
              <div className="flex min-h-32 flex-1 flex-col gap-2 p-2">
                {items.map((p) => (
                  <Link
                    key={p.id}
                    to={`/contacts/${p.id}`}
                    draggable
                    onDragStart={(e) => {
                      setDragId(p.id)
                      e.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragEnd={() => {
                      setDragId(null)
                      setOverStage(null)
                    }}
                    className={cn(
                      'group cursor-grab rounded-lg bg-white p-3 shadow-xs ring-1 ring-slate-200 transition hover:shadow-md hover:ring-slate-300 active:cursor-grabbing',
                      dragId === p.id && 'opacity-40',
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <Avatar contact={p} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-700">{fullName(p)}</p>
                        {p.company && (
                          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                            <Building2 className="size-3 shrink-0" /> {p.company}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <TemperatureBadge value={p.temperature} />
                      {p.estimated_value ? <span className="text-sm font-semibold text-slate-800 tabular-nums">{moneyShort(p.estimated_value)}</span> : null}
                    </div>
                    {p.next_follow_up_at && (
                      <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                        <FollowUpBadge value={p.next_follow_up_at} />
                      </div>
                    )}
                  </Link>
                ))}
                {items.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-lg border-2 border-dashed border-slate-200 text-xs text-slate-400">
                    Déposer ici
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
