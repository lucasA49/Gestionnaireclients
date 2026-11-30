import { useState } from 'react'
import { History } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import { Card } from '../components/ui/Card.jsx'
import Button from '../components/ui/Button.jsx'
import { Select } from '../components/ui/Form.jsx'
import { PageLoader, ErrorState } from '../components/ui/States.jsx'
import ActivityFeed from '../features/activity/ActivityFeed.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { activityService, teamService } from '../services/index.js'

const PAGE = 50

/** Journal d'activité de toute l'équipe (administrateurs) */
export default function Activity() {
  const [userId, setUserId] = useState('')
  const [more, setMore] = useState([])
  const [loadingMore, setLoadingMore] = useState(false)
  const [done, setDone] = useState(false)
  const { data: team } = useFetch(() => teamService.list(), [])
  const { data, loading, error, reload } = useFetch(() => {
    setMore([])
    setDone(false)
    return activityService.list({ user_id: userId || undefined, limit: PAGE })
  }, [userId])

  const items = [...(data ?? []), ...more]

  async function loadMore() {
    setLoadingMore(true)
    try {
      const next = await activityService.list({ user_id: userId || undefined, limit: PAGE, before: items.at(-1)?.created_at })
      setMore((m) => [...m, ...next])
      if (next.length < PAGE) setDone(true)
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Journal d'activité"
        description="Qui a fait quoi, et quand : créations, relances, devis, documents…"
        actions={
          <div className="w-full sm:w-56">
            <Select value={userId} onChange={(e) => setUserId(e.target.value)} options={(team ?? []).map((u) => ({ value: u.id, label: u.name }))} placeholder="Toute l'équipe" aria-label="Filtrer par utilisateur" />
          </div>
        }
      />
      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Card className="overflow-hidden">
          <ActivityFeed items={items} showContact />
          {items.length >= PAGE && !done && (data?.length ?? 0) === PAGE && (
            <div className="border-t border-slate-100 p-3 text-center">
              <Button size="sm" variant="ghost" icon={History} onClick={loadMore} loading={loadingMore}>Afficher plus</Button>
            </div>
          )}
        </Card>
      )}
    </>
  )
}
