import { Component, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { parseRoute, SitePage } from './pages/SitePages';
import './index.css';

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
