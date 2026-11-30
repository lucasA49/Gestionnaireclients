import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <p className="mt-4 text-slate-500">Cette page n'existe pas.</p>
      <Link to="/" className="mt-6 inline-block text-brand-600 hover:underline">Retour à l'accueil</Link>
    </div>
  )
}
