import { Routes, Route } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Prospects from './pages/Prospects.jsx'
import Clients from './pages/Clients.jsx'
import ContactDetail from './pages/ContactDetail.jsx'
import FollowUps from './pages/FollowUps.jsx'
import Quotes from './pages/Quotes.jsx'
import QuoteEditor from './pages/QuoteEditor.jsx'
import Settings from './pages/Settings.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="prospection" element={<Prospects />} />
        <Route path="clients" element={<Clients />} />
        <Route path="contacts/:id" element={<ContactDetail />} />
        <Route path="relances" element={<FollowUps />} />
        <Route path="devis" element={<Quotes />} />
        <Route path="devis/nouveau" element={<QuoteEditor />} />
        <Route path="devis/:id" element={<QuoteEditor />} />
        <Route path="parametres" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
