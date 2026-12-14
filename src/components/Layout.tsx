import { useState, useEffect, useLayoutEffect, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import ConsoleShell from './console/ConsoleShell';
import { consoleKindFor } from './console/consoleNav';
import { useUserStore } from '../store/useUserStore';
import { useSiteSettings } from '../store/useSiteSettings';
import { useSavedStore } from '../store/useSavedStore';
import RequirePhoneModal from './RequirePhoneModal';
import PageLoading from './PageLoading';
import { api } from '../utils/api';
import { markSpaSessionStarted } from '../utils/spaSession';

interface Props { readonly children: React.ReactNode }

export default function Layout({ children }: Props) {
  const { user, isAuthenticated } = useUserStore();
  const { fetch: fetchSite } = useSiteSettings();
  const { load: loadSaved } = useSavedStore();
  const location = useLocation();

  useEffect(() => { fetchSite(); }, []);
  // Runs on every route's Layout mount (child effects fire before parent
  // effects on the same commit, so a page reading hasSpaSessionStarted() in
  // its OWN mount effect still sees the pre-this-page value) — marks "the
  // SPA is already running" for pages that need to distinguish a fresh
  // external open (QR scan, shared link) from ordinary in-app navigation.
  useEffect(() => { markSpaSessionStarted(); }, []);
  useEffect(() => { if (isAuthenticated && user) loadSaved(user.id); }, [isAuthenticated, user?.id]);
  // Daily streak check-in — once per browser session
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (sessionStorage.getItem('adslife_checkin')) return;
    sessionStorage.setItem('adslife_checkin', '1');
    api.post('/auth/checkin').then((r) => {
      const d = r.data?.data;
      if (d?.coins_awarded > 0) {
        import('react-hot-toast').then(({ default: toast }) =>
          toast.success(`🔥 ${d.streak}-day streak! +${d.coins_awarded} coins`));
      }
    }).catch(() => sessionStorage.removeItem('adslife_checkin'));
  }, [isAuthenticated, user?.id]);

  // Every Layout page renders inside the Google-console shell: the customer
  // app ('app'), the Business console (/vendor/*) and the Admin console
  // (/admin/*). The attributes live on <html> so portalled modals/toasts pick
  // up the theme too; set before paint to avoid a flash of the old theme.
  const consoleKind = consoleKindFor(location.pathname);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.ui = 'console';
    root.dataset.console = consoleKind;
    return () => {
      delete root.dataset.ui;
      delete root.dataset.console;
    };
  }, [consoleKind]);

  // The document itself scrolls; React Router doesn't reset that on
  // navigation, so start each page at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const stored = localStorage.getItem('adslife-theme');
    const prefersDark = globalThis.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldBeDark = stored === 'dark' || (!stored && prefersDark);
    document.documentElement.classList.toggle('dark', shouldBeDark);
    setDarkMode(shouldBeDark);
  }, []);

  const toggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('adslife-theme', next ? 'dark' : 'light');
  };

  return (
    <>
      <RequirePhoneModal />
      <ConsoleShell kind={consoleKind} darkMode={darkMode} onToggleDark={toggleDark}>
        {/* Pages load on demand (utils/lazyPage): keep the header/sidebar up
            and show the spinner only in the content area meanwhile. */}
        <Suspense fallback={<PageLoading />}>{children}</Suspense>
      </ConsoleShell>
    </>
  );
}
