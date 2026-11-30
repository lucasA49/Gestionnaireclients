import { useEffect, useState } from 'react'

// ---------------------------------------------------------------
//  Application installable (PWA)
//  - le service worker est enregistré uniquement en production (en développement il gênerait Vite)
//  - Android / Chrome / Edge : bouton « Installer » via l'événement beforeinstallprompt
//  - iPhone / iPad : pas d'installation automatique → on affiche la marche à suivre (Partager → Sur l'écran d'accueil)
// ---------------------------------------------------------------

let deferredPrompt = null
const listeners = new Set()
const notify = () => listeners.forEach((l) => l())

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker non enregistré :', err))
  })
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // on garde l'invitation pour notre propre bouton
    deferredPrompt = e
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** { canPrompt, installed, ios, install() } */
export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => listeners.delete(l)
  }, [])
  return {
    canPrompt: Boolean(deferredPrompt),
    installed: isStandalone(),
    ios: isIos(),
    async install() {
      if (!deferredPrompt) return false
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      deferredPrompt = null
      notify()
      return outcome === 'accepted'
    },
  }
}
