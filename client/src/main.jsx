import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import { useTheme } from './lib/theme.js'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.jsx'
import { ConfirmProvider } from './components/ui/Confirm.jsx'
import { AuthProvider } from './features/auth/AuthContext.jsx'
import { registerServiceWorker } from './lib/pwa.js'

registerServiceWorker()

// Notifications aux couleurs du thème en cours
function ThemedToaster(props) {
  const { resolved } = useTheme()
  return <Toaster theme={resolved} {...props} />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ConfirmProvider>
          <App />
          <ThemedToaster
            position="bottom-right"
            richColors
            closeButton
            // mobile : au-dessus de la barre d'onglets
            mobileOffset={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))', left: 12, right: 12 }}
            toastOptions={{ style: { fontFamily: 'inherit' } }}
          />
        </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
