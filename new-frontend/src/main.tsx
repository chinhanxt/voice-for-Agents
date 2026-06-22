import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { UIContextProvider } from './contexts/UIContextProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UIContextProvider>
      <App />
    </UIContextProvider>
  </StrictMode>,
)
