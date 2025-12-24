import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    try { console.error('ErrorBoundary caught:', error, info); } catch (e) {}
    this.setState({ info });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const errText = (this.state.error && (this.state.error.stack || this.state.error.message)) || String(this.state.error) || 'Unknown error';

    return (
      <div style={{ padding: 20, background: '#fff4f2', borderRadius: 8, border: '1px solid #f5c2bf', color: '#6b0f0a' }}>
        <h3 style={{ marginTop: 0 }}>Something went wrong</h3>
        <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 240, overflow: 'auto', background: '#fff', padding: 12, borderRadius: 6 }}>{errText}</pre>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button onClick={() => window.location.reload()} style={{ padding: '8px 12px' }}>Reload</button>
          <button onClick={() => { try { navigator.clipboard.writeText(errText); alert('Error copied to clipboard'); } catch (e) { alert('Could not copy'); }}} style={{ padding: '8px 12px' }}>Copy error</button>
        </div>
      </div>
    );
  }
}
