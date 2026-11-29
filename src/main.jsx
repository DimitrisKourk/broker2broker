import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './FrontEnd/i18n'
import App from './FrontEnd/routes/App/App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
