import { pushService } from '../services/index.js'
import { isIos, isStandalone } from './pwa.js'

// ---------------------------------------------------------------
//  Notifications push sur cet appareil.
//  iPhone / iPad : uniquement quand l'application est installée sur l'écran d'accueil (iOS 16.4+).
// ---------------------------------------------------------------

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Raison pour laquelle les notifications sont impossibles ici (ou null) */
export function pushBlocker() {
  if (isIos() && !isStandalone()) return "Sur iPhone, installez d'abord l'application sur l'écran d'accueil, puis ouvrez-la depuis son icône."
  if (!pushSupported()) return 'Ce navigateur ne prend pas en charge les notifications.'
  if (!window.isSecureContext) return 'Les notifications nécessitent une connexion sécurisée (https).'
  if (Notification.permission === 'denied') return 'Les notifications sont bloquées pour ce site : autorisez-les dans les réglages du navigateur.'
  return null
}

const urlBase64ToUint8Array = (base64) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration()
  if (existing) return navigator.serviceWorker.ready
  await navigator.serviceWorker.register('/sw.js')
  return navigator.serviceWorker.ready
}

export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

/** Active les notifications : demande l'autorisation puis enregistre l'appareil */
export async function enablePush() {
  const blocker = pushBlocker()
  if (blocker) throw new Error(blocker)
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Autorisation refusée : les notifications ne pourront pas s’afficher.')
  const { publicKey } = await pushService.status()
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  // Abonnement créé avec une autre clé (ex. base réinitialisée) : on le recrée
  if (sub && sub.options?.applicationServerKey) {
    const current = btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    if (current !== publicKey) {
      await sub.unsubscribe()
      sub = null
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) })
  await pushService.subscribe(sub.toJSON())
  return sub
}

export async function disablePush() {
  const sub = await currentSubscription()
  if (!sub) return
  await pushService.unsubscribe(sub.endpoint).catch(() => {})
  await sub.unsubscribe()
}
