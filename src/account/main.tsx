import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource/caveat/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Account } from './Account'
import './account.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Account />
  </StrictMode>,
)
