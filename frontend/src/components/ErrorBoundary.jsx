import { Component } from 'react';

export default class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, info) {
        console.error('ErrorBoundary caught:', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '20px',
                    background: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    textAlign: 'center',
                    padding: '2rem',
                }}>
                    <div style={{
                        fontSize: '56px',
                        marginBottom: '8px',
                        filter: 'drop-shadow(0 0 24px rgba(139,92,246,0.4))',
                    }}>⚡</div>
                    <h1 style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: 'clamp(1.5rem, 4vw, 2.5rem)',
                        fontWeight: 700,
                        background: 'linear-gradient(135deg, #f6a6ac, #f7c9cc)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        backgroundClip: 'text',
                    }}>Something went wrong</h1>
                    <p style={{ color: 'var(--text-secondary)', maxWidth: '400px', fontSize: '15px', lineHeight: 1.6 }}>
                        An unexpected error occurred. This has been logged. Try reloading the page.
                    </p>
                    {this.state.error && (
                        <pre style={{
                            maxWidth: '500px',
                            overflow: 'auto',
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '10px',
                            padding: '12px 16px',
                            fontSize: '11px',
                            color: '#f87171',
                            textAlign: 'left',
                            lineHeight: 1.5,
                        }}>
                            {this.state.error.message}
                        </pre>
                    )}
                    <button
                        onClick={() => window.location.reload()}
                        style={{
                            padding: '12px 28px',
                            borderRadius: '10px',
                            background: 'linear-gradient(135deg, #f6a6ac, #f7c9cc)',
                            color: 'white',
                            fontWeight: 600,
                            fontSize: '14px',
                            cursor: 'pointer',
                            border: 'none',
                            marginTop: '8px',
                            transition: 'opacity 0.2s',
                        }}
                        onMouseEnter={e => e.target.style.opacity = '0.85'}
                        onMouseLeave={e => e.target.style.opacity = '1'}
                    >
                        Reload Page
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}
