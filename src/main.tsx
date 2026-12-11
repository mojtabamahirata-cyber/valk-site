import { Component, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { parseRoute, SitePage } from './pages/SitePages';
import './index.css';

// Valk API bridge: GitHub Pages frontend -> Cloudflare Worker backend.
declare global {
  interface Window { VALK_CONFIG?: { apiBase?: string } }
}
(() => {
  const apiBase = (window.VALK_CONFIG?.apiBase || '').replace(/\/+$/, '');
  const originalFetch = window.fetch.bind(window);
  const tokenKey = 'valk_cloud_session';
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    let url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith('/api/') || url.startsWith('/auth/')) {
      if (!apiBase) return Promise.reject(new Error('Valk API is not configured yet.'));
      url = apiBase + url;
      const headers = new Headers(input instanceof Request ? input.headers : undefined);
      new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
      const token = localStorage.getItem(tokenKey);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return originalFetch(url, { ...init, headers, credentials: 'omit' });
    }
    return originalFetch(input, init);
  }) as typeof window.fetch;

  window.addEventListener('message', (event: MessageEvent) => {
    if (!apiBase || event.origin !== new URL(apiBase).origin) return;
    if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && typeof event.data.token === 'string') {
      localStorage.setItem(tokenKey, event.data.token);
      window.dispatchEvent(new CustomEvent('valk-auth-updated'));
    }
    if (event.data?.type === 'OAUTH_AUTH_ERROR') {
      localStorage.removeItem(tokenKey);
    }
  });
})();


// يعرض الخطأ على الشاشة بدل صفحة بيضاء
class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) };
  }
  render() {
    if (this.state.error) {
      return (
        <pre dir="ltr" style={{ padding: '2rem', whiteSpace: 'pre-wrap', fontSize: 14, color: '#991B1B' }}>
          Valk failed to start:{'\n'}{this.state.error}
        </pre>
      );
    }
    return this.props.children;
  }
}

// توجيه بسيط بالـ hash: "#/features" ... تفتح صفحات الموقع، وأي شي ثاني يفتح الصفحة الرئيسية.
function Root() {
  const [page, setPage] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onHash = () => setPage(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return page ? <SitePage page={page} /> : <App />;
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Root />
  </ErrorBoundary>
);
