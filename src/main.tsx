import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import PixelCursor from './components/PixelCursor'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <PixelCursor />
  </React.StrictMode>,
)
