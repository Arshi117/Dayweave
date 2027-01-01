import React from 'react'
import ReactDOM from 'react-dom/client'
import { readLanguage, say, setLanguage } from '../../shared/language'
import { App } from './App'
import './app.css'

setLanguage(readLanguage(null, navigator.language))
const preview = import.meta.env.DEV && !window.focusControls && new URLSearchParams(location.search).has('preview')
if (preview) (await import('./ui-preview')).initializeUiPreview()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.focusControls ? <App /> : <p className="nobridge">{say`请从桌面打开 Dayweave。`}</p>}
  </React.StrictMode>
)
