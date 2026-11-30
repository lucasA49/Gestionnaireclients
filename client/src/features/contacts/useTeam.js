import { useEffect, useState } from 'react'
import { teamService } from '../../services/index.js'

// Annuaire de l'équipe, chargé une seule fois par session
let cache = null
let pending = null

export function useTeam() {
  const [team, setTeam] = useState(cache ?? [])
  useEffect(() => {
    if (cache) return
    pending ??= teamService.list().then((t) => (cache = t)).finally(() => (pending = null))
    pending.then(setTeam).catch(() => {})
  }, [])
  return team
}
