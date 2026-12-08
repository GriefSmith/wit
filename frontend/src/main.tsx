import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tokens.css'
import './chrome.css'
import '@blocknote/mantine/style.css'
import './index.css'
import { WitPinsProvider } from './context/WitPinsContext'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WitPinsProvider>
      <App />
    </WitPinsProvider>
  </StrictMode>,
)
