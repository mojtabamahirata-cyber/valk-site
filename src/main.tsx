import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { parseRoute, SitePage } from './pages/SitePages';
import './index.css';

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

createRoot(document.getElementById('root')!).render(<Root />);
