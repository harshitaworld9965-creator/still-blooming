import React from 'react';
import { createRoot } from 'react-dom/client';
import { StoreProvider } from './store.jsx';
import App from './App.jsx';
import '@fontsource-variable/nunito';
import './styles.css';

// If anything crashes, show a friendly card with the error instead of a blank screen.
// Your data is safe either way: it's saved before anything is drawn.
class SafetyNet extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('Still Blooming crashed:', error, info);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <div className="crash-card">
          <h2>Something went wrong</h2>
          <p>Your data is safe. Tap below to reload.</p>
          <button className="btn big" onClick={() => window.location.reload()}>Reload</button>
          <p className="crash-msg">{String(this.state.error?.message || this.state.error)}</p>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SafetyNet>
      <StoreProvider>
        <App />
      </StoreProvider>
    </SafetyNet>
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
}

// Ask the browser not to clear this app's data when space runs low.
navigator.storage?.persist?.();