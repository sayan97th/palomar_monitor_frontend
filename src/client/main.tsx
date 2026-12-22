import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './app'
import { ErrorBoundary } from './components/ErrorBoundary'

const Boundary = ErrorBoundary as any

// No AuthGate / LoginView: the ServiceNow session already identifies the user,
// so the dashboard mounts immediately.
const rootElement = document.getElementById('root')
if (rootElement) {
    ReactDOM.createRoot(rootElement).render(
        <Boundary>
            <App />
        </Boundary>
    )
}
