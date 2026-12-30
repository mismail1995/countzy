import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
import './soft-light.css'
import './reference-site-system.css'
import './clay-theme.css'

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    // Keep a useful browser-console record without sending user text anywhere.
    console.error('Countzy interface error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-error" role="alert" aria-labelledby="app-error-title">
          <div className="app-error-card">
            <a className="app-error-brand" href="/" aria-label="Countzy home">Countzy</a>
            <h1 id="app-error-title">Something went wrong</h1>
            <p>The counter could not load correctly. Your text is not sent to our servers. Please reload the page and try again.</p>
            <button type="button" onClick={() => window.location.reload()}>Reload Countzy</button>
            <p><a href="https://github.com/mismail1995/countzy/issues" target="_blank" rel="noopener noreferrer">Report this issue on GitHub</a></p>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
)

import './theme-button.css'
import './modern-ui.css'

import './countzy-blue-theme.css'
