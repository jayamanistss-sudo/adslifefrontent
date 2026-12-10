import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, Search, Moon, Sun, Languages, ChevronDown, ChevronRight, LogOut, User, Settings,
  X, Check, ArrowLeft, ShieldCheck, Store, PanelLeftClose, PanelLeftOpen, CornerDownLeft,
  Compass, Users2, Trophy, LogIn,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUserStore } from '../../store/useUserStore';
import { usePermissionStore } from '../../store/usePermissionStore';
import { useSiteSettings } from '../../store/useSiteSettings';
import { useLocaleStore } from '../../store/useLocaleStore';
import { t } from '../../i18n/translate';
import { api, endpoints } from '../../utils/api';
import { haptic } from '../../utils/haptics';
import NotificationPanel from '../NotificationPanel';
import {
  ADMIN_NAV, VENDOR_NAV, APP_NAV, CONSOLE_TITLES, findNavItem, matchesPath,
  type ConsoleKind, type ConsoleNavGroup, type ConsoleNavItem,
} from './consoleNav';

interface Props {
  readonly children: React.ReactNode;
  readonly kind: ConsoleKind;
  readonly darkMode: boolean;
  readonly onToggleDark: () => void;
}

const NAV_W = 256;
const NAV_W_COLLAPSED = 72;
const COLLAPSE_KEY = 'adslife-console-nav';
const NAV_DEFS: Record<ConsoleKind, ConsoleNavGroup[]> = { app: APP_NAV, admin: ADMIN_NAV, vendor: VENDOR_NAV };

/** Roboto (Google's UI font) is loaded on first use of the shell. */
function useConsoleFont() {
  useEffect(() => {
    if (document.getElementById('console-font')) return;
    const link = document.createElement('link');
    link.id = 'console-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap';
    document.head.appendChild(link);
  }, []);
}

interface SearchHit { item: ConsoleNavItem; kind: ConsoleKind; group?: string }

export default function ConsoleShell({ children, kind, darkMode, onToggleDark }: Props) {
  useConsoleFont();
  const { user, isAuthenticated, logout } = useUserStore();
  const { can, isSuperAdmin, loaded: permissionsLoaded } = usePermissionStore();
  const { settings: site } = useSiteSettings();
  const { locale, setLocale } = useLocaleStore();
  const location = useLocation();
  const navigate = useNavigate();

  const siteName = site.site_name || 'AdsLife';
  const isAdmin = isAuthenticated && user?.role === 'admin';
  const isVendorish = isAuthenticated && (user?.role === 'vendor' || user?.role === 'admin');
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === 'collapsed');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? 'expanded' : 'collapsed');
      return !c;
    });
  };

  // ── Nav filtered by sign-in, role and RBAC ───────────────────
  const filterGroups = (groups: ConsoleNavGroup[], forKind: ConsoleKind): ConsoleNavGroup[] =>
    groups
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => {
          if (it.auth && !isAuthenticated) return false;
          if (it.superOnly) return isAdmin && isSuperAdmin;
          // Super Admin, or permissions still loading → show everything so the
          // nav doesn't flash empty (the route itself still enforces access).
          if (forKind === 'admin' && it.moduleKey && permissionsLoaded && !isSuperAdmin) {
            return can(it.moduleKey, 'view');
          }
          return true;
        }),
      }))
      .filter((g) => g.items.some((i) => !i.hidden));

  const adminGroups = useMemo(
    () => (isAdmin ? filterGroups(ADMIN_NAV, 'admin') : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, isSuperAdmin, permissionsLoaded, can],
  );
  const vendorGroups = useMemo(() => filterGroups(VENDOR_NAV, 'vendor'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, isSuperAdmin, isAuthenticated]);

  const consoleHome = (k: ConsoleKind) => {
    if (k === 'app') return '/feed';
    if (k === 'vendor') return '/vendor/dashboard';
    return adminGroups.flatMap((g) => g.items).find((i) => !i.hidden)?.to ?? '/admin/dashboard';
  };

  const appGroups = useMemo(() => {
    const gs = filterGroups(APP_NAV, 'app');
    const manage: ConsoleNavItem[] = [
      ...(isVendorish ? [{ to: '/vendor/dashboard', label: CONSOLE_TITLES.vendor, icon: Store }] : []),
      ...(isAdmin ? [{ to: consoleHome('admin'), label: CONSOLE_TITLES.admin, icon: ShieldCheck }] : []),
    ];
    return manage.length ? [...gs, { title: 'Manage', items: manage }] : gs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isVendorish, isAdmin, adminGroups]);

  const groups = kind === 'admin' ? adminGroups : kind === 'vendor' ? vendorGroups : appGroups;
  const spaces: ConsoleKind[] = ['app', ...(isVendorish ? ['vendor' as const] : []), ...(isAdmin ? ['admin' as const] : [])];
  const spaceLabel = (k: ConsoleKind) => (k === 'app' ? `${siteName} app` : CONSOLE_TITLES[k]);
  const spaceShort = (k: ConsoleKind) => (k === 'app' ? 'App' : k === 'vendor' ? 'Business' : 'Admin');
  const spaceIcon = (k: ConsoleKind, size = 16) =>
    k === 'admin' ? <ShieldCheck size={size} /> : k === 'vendor' ? <Store size={size} /> : <Compass size={size} />;

  // ── Breadcrumb (consoles only) ───────────────────────────────
  const current = findNavItem(NAV_DEFS[kind], location.pathname);
  const isSubPage = current && location.pathname !== current.item.to && !current.item.hidden && kind !== 'app';

  // ── Close popovers on route change / outside click ───────────
  // (adjust-state-during-render instead of a setState-in-effect)
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setDrawerOpen(false);
    setSwitcherOpen(false);
    setAccountOpen(false);
  }

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) setSwitcherOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Lock body scroll while the mobile drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [drawerOpen]);

  // ── Search ───────────────────────────────────────────────────
  // App: live offer search (debounced → /feed?q=…), synced from the URL.
  // Consoles: jump-to-page search with a results menu.
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeHit, setActiveHit] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the box in sync with /feed?q= (shared links, the feed's own "Clear").
  const feedQuery = location.pathname === '/feed' ? (new URLSearchParams(location.search).get('q') ?? '') : null;
  const [syncedFeedQuery, setSyncedFeedQuery] = useState<string | null>(null);
  if (kind === 'app' && feedQuery !== syncedFeedQuery) {
    setSyncedFeedQuery(feedQuery);
    if (feedQuery !== null) setQuery(feedQuery);
  }

  const goToOfferSearch = (q: string) => navigate(q ? `/feed?q=${encodeURIComponent(q)}` : '/feed', { replace: true });
  useEffect(() => () => { if (searchDebounce.current) clearTimeout(searchDebounce.current); }, []);

  const onQueryChange = (value: string) => {
    setQuery(value);
    setActiveHit(0);
    if (kind === 'app') {
      if (searchDebounce.current) clearTimeout(searchDebounce.current);
      searchDebounce.current = setTimeout(() => goToOfferSearch(value.trim()), 350);
    } else {
      setSearchOpen(true);
    }
  };

  const allHits: SearchHit[] = useMemo(() => {
    const hits: SearchHit[] = [];
    const push = (k: ConsoleKind, gs: ConsoleNavGroup[]) =>
      gs.forEach((g) => g.items.forEach((item) => {
        if (!item.hidden) hits.push({ item, kind: k, group: g.title });
      }));
    // Current console first, so its pages rank above the other console's.
    if (kind === 'admin') { push('admin', adminGroups); push('vendor', isAdmin ? vendorGroups : []); }
    else { push('vendor', vendorGroups); if (isAdmin) push('admin', adminGroups); }
    return hits;
  }, [kind, adminGroups, vendorGroups, isAdmin]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allHits.filter((h) => h.kind === kind).slice(0, 8);
    return allHits
      .filter((h) => `${h.item.label} ${h.group ?? ''} ${CONSOLE_TITLES[h.kind]}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, allHits, kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tgt = e.target as HTMLElement;
      if (tgt.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    const onDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const goTo = (to: string) => {
    setQuery('');
    setSearchOpen(false);
    searchRef.current?.blur();
    navigate(to);
  };

  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (kind === 'app') {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (searchDebounce.current) clearTimeout(searchDebounce.current);
        goToOfferSearch(query.trim());
      } else if (e.key === 'Escape') searchRef.current?.blur();
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveHit((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveHit((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); const hit = results[activeHit]; if (hit) goTo(hit.item.to); }
    else if (e.key === 'Escape') { setSearchOpen(false); searchRef.current?.blur(); }
  };

  const clearSearch = () => {
    setQuery('');
    setActiveHit(0);
    if (kind === 'app') {
      if (searchDebounce.current) clearTimeout(searchDebounce.current);
      if (location.pathname === '/feed') goToOfferSearch('');
    }
  };

  const handleLogout = async () => {
    try { await api.post(endpoints.logout); } catch { /* ignore */ }
    logout?.();
    navigate('/login');
  };

  const brandMark = (
    <div className="brand-mark brand-mark-md">
      {site.site_logo_url
        ? <img src={site.site_logo_url} alt="" className="w-full h-full object-contain p-0.5" />
        : (siteName[0] ?? 'A')}
    </div>
  );

  const avatar = (size: string) => (
    <div className={`user-avatar ${size}`}>
      {user?.avatarUrl
        ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
        : (user?.name?.[0]?.toUpperCase() ?? 'U')}
    </div>
  );

  // ── Nav list (shared by desktop sidebar + mobile drawer) ─────
  const renderNav = (rail: boolean) => (
    <>
      {groups.map((g, gi) => (
        <div key={g.title ?? `g${gi}`} className={gi > 0 ? 'mt-1' : ''}>
          {g.title && !rail && <div className="cnav-section">{t(g.title, locale)}</div>}
          {g.title && rail && gi > 0 && <div className="mx-4 my-2 h-px bg-[var(--border)]" />}
          {g.items.filter((i) => !i.hidden).map((item) => {
            const active = current?.item.to === item.to
              || (!!current?.item.hidden && matchesPath(location.pathname, item.to));
            const Icon = item.icon;
            const label = t(item.label, locale);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={rail ? label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`cnav-item ${active ? 'active' : ''} ${rail ? 'rail' : ''}`}
              >
                <Icon size={18} className="flex-shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                {!rail && <span className="truncate">{label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );

  // ── Mobile bottom navigation (app only) ──────────────────────
  const bottomNav: { to: string; label: string; icon: React.ElementType; match?: string[] }[] = [
    { to: '/feed', label: t('Discover', locale), icon: Compass, match: ['/', '/offer', '/shop', '/map'] },
    { to: '/group-deals', label: t('Group Deals', locale), icon: Users2 },
    { to: '/leaderboard', label: t('Leaderboard', locale), icon: Trophy },
    isAuthenticated
      ? { to: '/profile', label: t('Profile', locale), icon: User, match: ['/settings'] }
      : { to: '/login', label: t('Sign In', locale), icon: LogIn },
    ...(isVendorish ? [{ to: '/vendor/dashboard', label: 'Business', icon: Store }] : []),
  ];

  const navW = collapsed ? NAV_W_COLLAPSED : NAV_W;
  const isApp = kind === 'app';

  return (
    <div
      className="console-root min-h-screen bg-[var(--console-frame)] text-[var(--text)]"
      style={{ '--cnav-w': `${navW}px` } as React.CSSProperties}
    >
      {/* ═════════ Top app bar ═════════ */}
      <header className="console-topbar fixed inset-x-0 top-0 z-50 h-14 md:h-16 flex items-center gap-1 md:gap-2 pl-1 pr-2 md:px-3">
        <button
          type="button"
          className="console-icon-btn md:hidden"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <button
          type="button"
          className="console-icon-btn hidden md:flex"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        >
          <Menu size={20} />
        </button>

        <Link to={consoleHome(kind)} className="flex items-center gap-2 px-1 md:px-2 flex-shrink-0" aria-label={siteName}>
          {brandMark}
          <span className="console-product hidden sm:block">{siteName}</span>
          {!isApp && <span className="console-product sm:hidden">{CONSOLE_TITLES[kind]}</span>}
        </Link>

        {/* Space switcher: app ⇄ Business console ⇄ Admin console */}
        {spaces.length > 1 && (
          <div className="relative hidden sm:block flex-shrink-0" ref={switcherRef}>
            <button
              type="button"
              className="console-chip"
              onClick={() => setSwitcherOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={switcherOpen}
            >
              {spaceIcon(kind)}
              <span>{isApp ? 'App' : CONSOLE_TITLES[kind]}</span>
              <ChevronDown size={16} className={`transition-transform ${switcherOpen ? 'rotate-180' : ''}`} />
            </button>
            {switcherOpen && (
              <div className="console-menu absolute left-0 top-full mt-1 w-64" role="menu">
                <div className="console-menu-label">Switch to</div>
                {spaces.map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="menuitemradio"
                    aria-checked={k === kind}
                    className="console-menu-item"
                    onClick={() => { setSwitcherOpen(false); if (k !== kind) navigate(consoleHome(k)); }}
                  >
                    {spaceIcon(k, 18)}
                    <span className="flex-1">{spaceLabel(k)}</span>
                    {k === kind && <Check size={16} className="text-[var(--primary)]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Search */}
        <div className={isApp ? 'flex-1 min-w-0 px-1 md:px-2' : 'hidden md:block flex-1 min-w-0 px-2'}>
          <div className="relative max-w-[720px] mx-auto" ref={searchBoxRef}>
            <div className={`console-search ${searchOpen ? 'open' : ''} ${isApp ? 'max-md:h-10' : ''}`}>
              <Search size={18} className="flex-shrink-0 text-[var(--text-secondary)]" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                onFocus={() => { if (!isApp) setSearchOpen(true); }}
                onKeyDown={onSearchKey}
                placeholder={isApp
                  ? t('Search offers, stores…', locale)
                  : `Search ${kind === 'admin' ? 'admin' : 'business'} pages`}
                aria-label={isApp ? 'Search offers and stores' : 'Search console pages'}
                className="console-search-input flex-1 min-w-0 bg-transparent outline-none text-[0.9375rem] text-[var(--text)] placeholder-[var(--text-secondary)]"
              />
              {query
                ? (
                  <button type="button" className="console-icon-btn !w-8 !h-8" onClick={clearSearch} aria-label="Clear search">
                    <X size={16} />
                  </button>
                )
                : <kbd className="console-kbd hidden md:inline-flex">/</kbd>}
            </div>
            {!isApp && searchOpen && (
              <div className="console-menu absolute inset-x-0 top-full mt-1 max-h-[60vh] overflow-y-auto" role="listbox">
                {results.length === 0 ? (
                  <div className="px-4 py-6 text-sm text-[var(--text-secondary)] text-center">No pages match “{query}”</div>
                ) : (
                  <>
                    <div className="console-menu-label">{query ? 'Pages' : `${CONSOLE_TITLES[kind]} pages`}</div>
                    {results.map((hit, i) => {
                      const Icon = hit.item.icon;
                      return (
                        <button
                          key={`${hit.kind}-${hit.item.to}`}
                          type="button"
                          role="option"
                          aria-selected={i === activeHit}
                          data-active={i === activeHit}
                          className="console-menu-item"
                          onMouseEnter={() => setActiveHit(i)}
                          onClick={() => goTo(hit.item.to)}
                        >
                          <Icon size={18} className="text-[var(--text-secondary)]" />
                          <span className="flex-1 truncate">{hit.item.label}</span>
                          <span className="text-xs text-[var(--text-muted)] truncate">
                            {hit.kind !== kind ? CONSOLE_TITLES[hit.kind] : hit.group}
                          </span>
                          {i === activeHit && <CornerDownLeft size={14} className="text-[var(--text-muted)]" />}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right cluster */}
        <div className={`flex items-center gap-0.5 flex-shrink-0 ${isApp ? '' : 'ml-auto md:ml-0'}`}>
          <button
            type="button"
            className="console-icon-btn hidden sm:flex"
            onClick={() => setLocale(locale === 'ta' ? 'en' : 'ta')}
            title={locale === 'ta' ? 'Switch to English' : 'தமிழுக்கு மாற்று'}
            aria-label="Change language"
          >
            <Languages size={20} />
          </button>
          <button
            type="button"
            className="console-icon-btn hidden sm:flex"
            onClick={onToggleDark}
            title={t(darkMode ? 'Light mode' : 'Dark mode', locale)}
            aria-label={t(darkMode ? 'Light mode' : 'Dark mode', locale)}
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          {isAuthenticated ? (
            <>
              <div className="console-notif"><NotificationPanel /></div>
              <div className="relative ml-1" ref={accountRef}>
                <button
                  type="button"
                  className="rounded-full p-1 hover:bg-[var(--state-hover)] transition-colors"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                >
                  {avatar('user-avatar-sm')}
                </button>
                {accountOpen && (
                  <div className="console-menu absolute right-0 top-full mt-1 w-72" role="menu">
                    <div className="flex items-center gap-3 px-4 py-3">
                      {avatar('user-avatar-md')}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text)] truncate">{user?.name}</div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">{user?.email}</div>
                        <div className="text-xs text-[var(--text-muted)] capitalize">{user?.role}</div>
                      </div>
                    </div>
                    <div className="console-menu-divider" />
                    <Link to="/profile" className="console-menu-item" role="menuitem"><User size={18} /> {t('Profile', locale)}</Link>
                    <Link to="/settings" className="console-menu-item" role="menuitem"><Settings size={18} /> {t('Settings', locale)}</Link>
                    {!isApp && (
                      <Link to="/feed" className="console-menu-item" role="menuitem"><ArrowLeft size={18} /> Open {siteName} app</Link>
                    )}
                    <div className="console-menu-divider" />
                    <button type="button" className="console-menu-item" role="menuitem" onClick={handleLogout}>
                      <LogOut size={18} /> {t('Sign Out', locale)}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm ml-1 hidden sm:inline-flex">
              <LogIn size={15} /> {t('Sign In', locale)}
            </Link>
          )}
        </div>
      </header>

      {/* ═════════ Desktop navigation ═════════ */}
      <aside
        className="console-nav hidden md:flex fixed left-0 top-16 bottom-0 z-40 flex-col"
        style={{ width: navW }}
        aria-label={`${isApp ? siteName : CONSOLE_TITLES[kind]} navigation`}
      >
        <nav className={`flex-1 overflow-y-auto overflow-x-hidden py-2 ${collapsed ? 'px-2' : 'px-3'}`}>
          {renderNav(collapsed)}
        </nav>
        <div className={`border-t border-[var(--border)] py-2 ${collapsed ? 'px-2' : 'px-3'}`}>
          {!isApp && (
            <Link to="/feed" className={`cnav-item ${collapsed ? 'rail' : ''}`} title={collapsed ? `Open ${siteName} app` : undefined}>
              <ArrowLeft size={18} className="flex-shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Open {siteName} app</span>}
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`cnav-item w-full ${collapsed ? 'rail' : ''}`}
            title={collapsed ? 'Expand navigation' : undefined}
          >
            {collapsed
              ? <PanelLeftOpen size={18} className="flex-shrink-0" strokeWidth={1.75} />
              : <PanelLeftClose size={18} className="flex-shrink-0" strokeWidth={1.75} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* ═════════ Mobile drawer ═════════ */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-[60] bg-black/40 md:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              className="console-drawer fixed left-0 top-0 bottom-0 z-[61] w-[300px] max-w-[85vw] flex flex-col md:hidden"
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
              aria-label={`${isApp ? siteName : CONSOLE_TITLES[kind]} navigation`}
            >
              <div className="flex items-center gap-2 h-14 px-3 flex-shrink-0">
                {brandMark}
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="console-product">{siteName}</div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {isApp ? (site.site_tagline || 'Discover · Earn · Win') : CONSOLE_TITLES[kind]}
                  </div>
                </div>
                <button type="button" className="console-icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
                  <X size={20} />
                </button>
              </div>

              {spaces.length > 1 && (
                <div className="px-3 pb-2">
                  <div className="segmented-control w-full">
                    {spaces.map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`segmented-item flex-1 flex items-center justify-center gap-1.5 ${k === kind ? 'active' : ''}`}
                        onClick={() => { if (k !== kind) navigate(consoleHome(k)); }}
                      >
                        {spaceIcon(k, 14)} {spaceShort(k)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <nav className="flex-1 overflow-y-auto px-3 pb-2">
                {renderNav(false)}
              </nav>

              <div className="border-t border-[var(--border)] px-3 py-2 flex-shrink-0">
                {!isApp && (
                  <Link to="/feed" className="cnav-item"><ArrowLeft size={18} strokeWidth={1.75} /> Open {siteName} app</Link>
                )}
                {!isAuthenticated && (
                  <Link to="/login" className="cnav-item"><LogIn size={18} strokeWidth={1.75} /> {t('Sign In', locale)}</Link>
                )}
                <button type="button" className="cnav-item w-full" onClick={onToggleDark}>
                  {darkMode ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
                  {t(darkMode ? 'Light mode' : 'Dark mode', locale)}
                </button>
                <button type="button" className="cnav-item w-full" onClick={() => setLocale(locale === 'ta' ? 'en' : 'ta')}>
                  <Languages size={18} strokeWidth={1.75} /> {locale === 'ta' ? 'English' : 'தமிழ்'}
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ═════════ Content ═════════ */}
      <div className={`pt-14 md:pt-16 md:ml-[var(--cnav-w)] transition-[margin] duration-200 ease-out ${isApp ? 'pb-20 md:pb-0' : ''}`}>
        <main className="console-panel min-h-[calc(100dvh-3.5rem)] md:min-h-[calc(100dvh-4rem)] md:rounded-tl-[20px]">
          <div className="px-4 md:px-6 py-4 md:py-5">
            {!isApp && current && (
              <nav aria-label="Breadcrumb" className="console-breadcrumb">
                <Link to={consoleHome(kind)}>{CONSOLE_TITLES[kind]}</Link>
                <ChevronRight size={14} className="flex-shrink-0 opacity-60" />
                {isSubPage ? (
                  <>
                    <Link to={current.item.to}>{current.item.label}</Link>
                    <ChevronRight size={14} className="flex-shrink-0 opacity-60" />
                    <span className="text-[var(--text)]">Details</span>
                  </>
                ) : (
                  <span className="text-[var(--text)]">{current.item.label}</span>
                )}
              </nav>
            )}
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>

      {/* ═════════ Mobile bottom navigation bar (M3) — app only ═════════ */}
      {isApp && (
        <nav className="console-bottom-nav md:hidden fixed inset-x-0 bottom-0 z-40 safe-area-pb" aria-label="Primary">
          <div className="flex items-stretch justify-around h-20 px-1">
            {bottomNav.map(({ to, label, icon: Icon, match }) => {
              const active = matchesPath(location.pathname, to)
                || (match ?? []).some((m) => (m === '/' ? location.pathname === '/' : matchesPath(location.pathname, m)));
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={() => haptic('light')}
                  aria-current={active ? 'page' : undefined}
                  className={`console-bottom-item ${active ? 'active' : ''}`}
                >
                  <span className="console-bottom-indicator">
                    <Icon size={22} strokeWidth={active ? 2.25 : 1.75} />
                  </span>
                  <span className="truncate max-w-full">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
