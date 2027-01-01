import { createRoot } from 'react-dom/client'
import '@fontsource-variable/host-grotesk/wght.css'
import '../index.css'
import { NotFound } from './NotFound'

createRoot(document.getElementById('root')!).render(<NotFound />)
