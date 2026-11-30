import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'
import { PageLoader } from '../../components/ui/States.jsx'

// Pages réservées aux utilisateurs connectés
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="min-h-screen"><PageLoader /></div>
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

// Pages réservées aux administrateurs
export function RequireAdmin() {
  const { user } = useAuth()
  if (user?.role !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

// Pages publiques (connexion…) : inutile d'y être si on est déjà connecté
export function PublicOnly() {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen"><PageLoader /></div>
  if (user) return <Navigate to="/" replace />
  return <Outlet />
}
