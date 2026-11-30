import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import { RequireAuth, RequireAdmin, PublicOnly } from './features/auth/guards.jsx'
import Login from './pages/auth/Login.jsx'
import ForgotPassword from './pages/auth/ForgotPassword.jsx'
import ResetPassword from './pages/auth/ResetPassword.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Prospects from './pages/Prospects.jsx'
import Clients from './pages/Clients.jsx'
import ContactDetail from './pages/ContactDetail.jsx'
import FollowUps from './pages/FollowUps.jsx'
import Quotes from './pages/Quotes.jsx'
import NotFound from './pages/NotFound.jsx'

// Pages moins fréquentes chargées à la demande : démarrage plus rapide (surtout sur mobile).
// L'attente s'affiche dans la mise en page (voir AppLayout : <Suspense>).
const QuoteEditor = lazy(() => import('./pages/QuoteEditor.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Users = lazy(() => import('./pages/Users.jsx'))
const Stats = lazy(() => import('./pages/Stats.jsx'))
const Catalog = lazy(() => import('./pages/Catalog.jsx'))
const Templates = lazy(() => import('./pages/Templates.jsx'))
const Activity = lazy(() => import('./pages/Activity.jsx'))
const Account = lazy(() => import('./pages/Account.jsx'))

export default function App() {
  return (
    <Routes>
      {/* Pages publiques */}
      <Route element={<PublicOnly />}>
        <Route path="connexion" element={<Login />} />
        <Route path="mot-de-passe-oublie" element={<ForgotPassword />} />
      </Route>
      {/* Liens reçus par email : accessibles connecté ou non */}
      <Route path="reinitialiser-mot-de-passe" element={<ResetPassword />} />
      <Route path="invitation" element={<ResetPassword />} />

      {/* Application : connexion obligatoire */}
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="prospection" element={<Prospects />} />
          <Route path="clients" element={<Clients />} />
          <Route path="contacts/:id" element={<ContactDetail />} />
          <Route path="relances" element={<FollowUps />} />
          <Route path="devis" element={<Quotes />} />
          <Route path="devis/nouveau" element={<QuoteEditor />} />
          <Route path="devis/:id" element={<QuoteEditor />} />
          <Route path="statistiques" element={<Stats />} />
          <Route path="catalogue" element={<Catalog />} />
          <Route path="modeles" element={<Templates />} />
          <Route path="mon-compte" element={<Account />} />
          {/* Administration */}
          <Route element={<RequireAdmin />}>
            <Route path="utilisateurs" element={<Users />} />
            <Route path="activite" element={<Activity />} />
            <Route path="parametres" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
