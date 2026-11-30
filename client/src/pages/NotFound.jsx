import { Compass } from 'lucide-react'
import Button from '../components/ui/Button.jsx'
import { EmptyState } from '../components/ui/States.jsx'

export default function NotFound() {
  return (
    <EmptyState
      className="py-24"
      icon={Compass}
      title="Page introuvable"
      description="Cette page n'existe pas ou a été déplacée."
      action={<Button variant="primary" to="/">Retour au tableau de bord</Button>}
    />
  )
}
