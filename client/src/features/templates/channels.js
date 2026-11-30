import { Mail, Network, MessageSquare, Phone, MessageCircle } from 'lucide-react'

// Canaux proposés pour les modèles (sous-ensemble des canaux de relance du serveur)
export const TEMPLATE_CHANNELS = [
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'linkedin', label: 'LinkedIn', icon: Network },
  { value: 'sms', label: 'SMS', icon: MessageSquare },
  { value: 'appel', label: "Script d'appel", icon: Phone },
  { value: 'autre', label: 'Autre', icon: MessageCircle },
]
export const CHANNEL_INFO = Object.fromEntries(TEMPLATE_CHANNELS.map((c) => [c.value, c]))
