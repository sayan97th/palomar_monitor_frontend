import React from 'react'
import { Component } from 'react'

export class ErrorBoundary extends Component<any, any> {
    constructor(props: any) {
        super(props)
        this.state = { error: null }
    }

    static getDerivedStateFromError(error: Error) {
        return { error }
    }

    render() {
        if (this.state.error) {
            return (
                <div style={{ padding: '2rem', fontFamily: 'var(--snx-font-body)', color: 'var(--snx-color-text-primary)' }}>
                    <h2 style={{ marginBottom: '0.5rem' }}>Something went wrong</h2>
                    <p style={{ marginBottom: '1rem', color: 'var(--snx-color-text-secondary)' }}>
                        Reload the page to try again. If the problem persists, contact{' '}
                        <a href="mailto:reporting@97thfloor.com">reporting@97thfloor.com</a>.
                    </p>
                    <pre style={{ fontSize: '0.75rem', color: 'var(--snx-color-text-muted)', whiteSpace: 'pre-wrap' }}>
                        {this.state.error.message}
                    </pre>
                </div>
            )
        }
        return this.props.children
    }
}
