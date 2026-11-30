import { useEffect, useState, useSyncExternalStore } from 'react'

// Thème : 'light' | 'dark' | 'system' (suit le réglage du téléphone / de l'ordinateur)
const KEY = 'theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set()

function read() {
  try {
    return localStorage.getItem(KEY) || 'system'
  } catch {
    return 'system'
  }
}

function apply(pref, animate) {
  const dark = pref === 'dark' || (pref === 'system' && media().matches)
  const root = document.documentElement
  if (animate) {
    root.classList.add('theme-transition')
    setTimeout(() => root.classList.remove('theme-transition'), 250)
  }
  root.classList.toggle('dark', dark)
  // Couleur de la barre d'état du téléphone
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#030712' : '#020617')
}

export function setTheme(pref) {
  try {
    localStorage.setItem(KEY, pref)
  } catch {
    /* navigation privée : thème appliqué pour cette session seulement */
  }
  apply(pref, true)
  listeners.forEach((l) => l())
}

/** Thème choisi + thème effectif (résolu) ; se met à jour si le système change */
export function useTheme() {
  const pref = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
  )
  const [systemDark, setSystemDark] = useState(() => media().matches)
  useEffect(() => {
    const m = media()
    const onChange = () => {
      setSystemDark(m.matches)
      if (read() === 'system') apply('system', true)
    }
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [])
  const resolved = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
  return { theme: pref, resolved, setTheme }
}
