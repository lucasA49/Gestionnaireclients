import { useCallback, useEffect, useState } from 'react'
import { tagService } from '../../services/index.js'

// Étiquettes partagées entre les écrans (une seule requête, rafraîchie après chaque modification)
let cache = null
const listeners = new Set()

export async function refreshTags() {
  cache = await tagService.list()
  listeners.forEach((l) => l(cache))
  return cache
}

export function useTags() {
  const [tags, setTags] = useState(cache ?? [])
  useEffect(() => {
    listeners.add(setTags)
    if (!cache) refreshTags().catch(() => {})
    return () => listeners.delete(setTags)
  }, [])
  return { tags, refresh: useCallback(() => refreshTags(), []) }
}
