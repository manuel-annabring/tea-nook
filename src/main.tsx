import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { preventPageZoom } from './input/preventPageZoom.ts'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

preventPageZoom(document)

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
