import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import './index.css'
import App from './App.tsx'

// Browsers restore the last scroll position on refresh/back-forward by
// default ('auto'), and that native restoration can fire after Layout's own
// "reset scroll on route change" effect — so a page reloaded or reached via
// back/forward could still land scrolled past its own header even though
// in-app <Link> navigation was already fixed. Disabling native restoration
// makes Layout's explicit scrollTo the only thing that ever moves the page.
if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={googleClientId}>
      <App />
    </GoogleOAuthProvider>
  </StrictMode>,
)
