import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  TrendingUp, Zap, Clock, WifiOff, ChevronLeft, ChevronRight, ChevronUp,
  LayoutGrid, List, X, ArrowUpDown, ChevronDown, Eye, Bookmark, MapPin,
  Flame, Tag, Map as MapIcon, Check, Gift, AlertCircle, SearchX,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import PullToRefresh from '../components/ui/PullToRefresh';
import NearbyDropdown from '../components/NearbyDropdown';
import OfferCard from '../components/OfferCard';
import CategoryIcon from '../components/CategoryIcon';
import SpotlightHero from '../components/SpotlightHero';
import { SuggestedRail, FlashRail } from '../components/HomeRails';
import { useLocaleStore } from '../store/useLocaleStore';
import { t } from '../i18n/translate';
import { useUserStore } from '../store/useUserStore';
import { useGeolocation } from '../hooks/useGeolocation';
import { api, endpoints } from '../utils/api';
import type { Offer } from '../types';

const FILTER_TABS = [
  { key: 'all',      label: 'All',         icon: LayoutGrid },
  { key: 'trending', label: 'Trending',    icon: TrendingUp },
  { key: 'flash',    label: 'Flash Sales', icon: Zap },
  { key: 'ending',   label: 'Ending Soon', icon: Clock },
];

const SORT_OPTIONS = [
  { key: 'default',  label: 'Recommended' },
  { key: 'discount', label: 'Highest Discount' },
  { key: 'views',    label: 'Most Popular' },
];

function mapApiOffer(o: any): Offer {
  return {
    id: o.id, vendorId: o.vendor_id, title: o.title, description: o.description,
    category: o.category, discountPercent: Number.parseFloat(o.discount_percent) || 0,
    originalPrice: Number.parseFloat(o.original_price) || 0, offerPrice: Number.parseFloat(o.offer_price) || 0,
    imageUrl: o.image_url, bannerUrl: o.banner_url, couponCode: o.coupon_code,
    maxRedemptions: Number.parseInt(o.max_redemptions) || 0, currentRedemptions: Number.parseInt(o.current_redemptions) || 0,
    validFrom: o.valid_from, validUntil: o.valid_until, isFeatured: !!o.is_featured,
    isActive: !!o.is_active, views: Number.parseInt(o.views) || 0, clicks: Number.parseInt(o.clicks) || 0,
    saves: Number.parseInt(o.saves) || 0, createdAt: o.created_at, videoUrl: o.video_url || undefined,
    businessName: o.business_name, vendorLogo: o.vendor_logo, vendorCity: o.vendor_city,
    vendorLat: o.vlat ? Number.parseFloat(o.vlat) : undefined, vendorLng: o.vlng ? Number.parseFloat(o.vlng) : undefined,
    distance: o.distance === undefined ? undefined : Number.parseFloat(o.distance),
    vendorBadgeTier: o.vendor_badge_tier,
    source: o.source === 'web' ? 'web' : 'vendor',
  };
}

function timeLeft(until: string | undefined): string | null {
  if (!until) return null;
  const ms = new Date(until).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const h = Math.floor(ms / 3600000);
  if (h < 24) return `${h}h left`;
  return `${Math.floor(h / 24)}d left`;
}

type Category = { id: number; name: string; slug: string; icon: string; sort_order: number };

export default function Feed() {
  const { user } = useUserStore();
  const { locale } = useLocaleStore();
  const geo = useGeolocation();
  // Seed the feed with the user's last-known saved location so the very first
  // load is already ordered by their area (not the Chennai default). The moment
  // live GPS resolves we switch to it and the feed re-sorts automatically —
  // no manual refresh needed.
  const liveReady = !geo.loading && !geo.error;
  const lat = liveReady ? geo.lat : (user?.lat != null ? Number(user.lat) : geo.lat);
  const lng = liveReady ? geo.lng : (user?.lng != null ? Number(user.lng) : geo.lng);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const urlQuery = searchParams.get('q') ?? '';

  const [isOnline, setIsOnline]             = useState(globalThis.navigator.onLine);
  const [activeFilter, setActiveFilter]     = useState('all');
  const [nearbyRadius, setNearbyRadius]     = useState(0);
  const [openNow, setOpenNow]               = useState(false);
  const [search, setSearch]                 = useState(urlQuery);
  const [sortKey, setSortKey]               = useState('default');
  const [page, setPage]                     = useState(1);
  const [perPage]                           = useState(20);
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [apiOffers, setApiOffers]           = useState<Offer[]>([]);
  const [totalOffers, setTotalOffers]       = useState(0);
  const [apiCategories, setApiCategories]   = useState<Category[]>([]);
  const [sortOpen, setSortOpen]             = useState(false);
  const [viewMode, setViewMode]             = useState<'list' | 'grid'>('grid');
  const [showMoreCats, setShowMoreCats]     = useState(false);

  const CATS_LIMIT = 8;

  // REST is the single source of truth (search/category/distance/quick-filter/
  // sort/pagination are all applied server-side) — allOffers is already the
  // exact page to render, never the full result set.
  const allOffers     = apiOffers;
  const allCategories = apiCategories;

  // Abort an in-flight fetch when a newer one starts, so a slow response for
  // a stale search/filter can't land after (and overwrite) a fresher one.
  const fetchAbortRef = useRef<AbortController | null>(null);

  const fetchOffers = async () => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setLoading(true); setError(null);
    const cityParam = user?.city || 'Chennai';
    try {
      // Search + category + distance + quick-filter + sort are all applied
      // server-side; the API returns exactly the requested page.
      const flt = activeFilter === 'all' ? '' : activeFilter;
      const cat = activeCategory || '';
      const r = user
        ? await api.get(endpoints.feed(user.id, lat || 13.08, lng || 80.27, page, perPage, search, cat, nearbyRadius, flt, sortKey, openNow), { signal: controller.signal })
        : await api.get(endpoints.trending(cityParam, page, perPage, search, lat || 13.08, lng || 80.27, cat, nearbyRadius, flt, sortKey, openNow), { signal: controller.signal });
      if (r.data.success) {
        setApiOffers((r.data.data ?? []).map(mapApiOffer));
        setTotalOffers(r.data.total ?? 0);
      }
    } catch (err: any) {
      if (err?.code === 'ERR_CANCELED') return; // superseded by a newer fetch
      setError('Failed to load offers. Please check your connection.');
    } finally {
      if (fetchAbortRef.current === controller) setLoading(false);
    }
  };

  useEffect(() => { fetchOffers(); },
    [user?.id, lat, lng, search, activeCategory, nearbyRadius, activeFilter, sortKey, page, openNow]);
  const handleRefresh = async () => { await fetchOffers(); };

  useEffect(() => {
    api.get(endpoints.categoriesList()).then(r => setApiCategories(r.data.data ?? [])).catch(() => {});
  }, []);

  useEffect(() => {
    const goOnline  = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    globalThis.addEventListener('online',  goOnline);
    globalThis.addEventListener('offline', goOffline);
    return () => { globalThis.removeEventListener('online', goOnline); globalThis.removeEventListener('offline', goOffline); };
  }, []);

  useEffect(() => { setSearch(urlQuery); setPage(1); }, [urlQuery]);

  // Search, category, distance, quick-filter, sort and pagination are all
  // applied server-side now — allOffers already *is* the current page.
  const totalPages  = Math.max(1, Math.ceil(totalOffers / perPage));
  const pagedOffers = allOffers;

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setPage(p);
  };

  const currentSort = SORT_OPTIONS.find(s => s.key === sortKey)!;
  const activeCatObj = allCategories.find(c => c.slug === activeCategory);

  // Close the sort menu on an outside click
  const sortRef = useRef<HTMLDivElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sortOpen) return;
    const onDown = (e: MouseEvent) => {
      const tgt = e.target as Node;
      if (sortRef.current?.contains(tgt) || sortMenuRef.current?.contains(tgt)) return;
      setSortOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [sortOpen]);

  const clearSearch = () => { setSearch(''); navigate('/feed', { replace: true }); };
  const showRails = !search && !activeCategory && activeFilter === 'all' && sortKey === 'default';
  const resultTitle = search
    ? `Results for “${search}”`
    : activeCatObj?.name ?? FILTER_TABS.find(f => f.key === activeFilter)?.label ?? 'All';

  const pageItems = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
    .reduce<(number | '...')[]>((acc, p, i, arr) => {
      if (i > 0 && (p as number) - (arr[i - 1] as number) > 1) acc.push('...');
      acc.push(p);
      return acc;
    }, []);

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="max-w-[1400px] mx-auto">

      {/* ── System banners ── */}
      {!user && (
        <div className="flex items-center gap-3 sm:gap-4 px-4 py-3 mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <span className="tone-orange w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0">
            <Gift size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[var(--text)]">{t('Sign in to save offers & earn rewards', locale)}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 hidden sm:block">Join free — unlock saves, coins &amp; leaderboard</p>
          </div>
          <div className="flex flex-shrink-0 items-center gap-1">
            <Link to="/register" className="btn btn-ghost btn-sm hidden sm:inline-flex text-[var(--primary)]">{t('Sign Up', locale)}</Link>
            <Link to="/login" className="btn btn-primary btn-sm">{t('Login', locale)}</Link>
          </div>
        </div>
      )}
      {!isOnline && (
        <div role="status" className="mb-4 tone-amber rounded-xl px-4 py-3 flex items-center gap-3 text-sm">
          <WifiOff size={18} className="flex-shrink-0" />
          <span className="text-[var(--text)]">You are offline — showing cached data</span>
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 bg-[var(--danger-light)] rounded-xl px-4 py-3 flex items-center gap-3 text-sm">
          <AlertCircle size={18} className="flex-shrink-0 text-[var(--danger)]" />
          <span className="flex-1 text-[var(--text)]">{error}</span>
          <button type="button" onClick={() => { setError(null); globalThis.location.reload(); }}
            className="btn btn-ghost btn-sm flex-shrink-0 text-[var(--danger)]">Retry</button>
        </div>
      )}

      {/* ── Banner ads carousel (vendor-submitted, approved/live) ── */}
      <SpotlightHero onExplore={() => { window.scrollBy({ top: 400, behavior: 'smooth' }); }} />

      {/* ── Category chips ── */}
      {allCategories.length > 0 && (
        <section aria-label="Categories" className="mb-5">
          <div className={`flex gap-2 ${showMoreCats ? 'flex-wrap' : 'overflow-x-auto scrollbar-hide sm:flex-wrap sm:overflow-visible'} -mx-4 px-4 sm:mx-0 sm:px-0`}>
            <button
              type="button"
              aria-pressed={!activeCategory}
              onClick={() => { setActiveCategory(null); setPage(1); }}
              className={`gchip ${!activeCategory ? 'selected' : ''}`}
            >
              {!activeCategory ? <Check size={16} /> : <LayoutGrid size={16} />} All
            </button>
            {(showMoreCats ? allCategories : allCategories.slice(0, CATS_LIMIT)).map((cat) => {
              const active = activeCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => { setActiveCategory(active ? null : cat.slug); setPage(1); }}
                  className={`gchip ${active ? 'selected' : ''}`}
                >
                  {active ? <Check size={16} /> : <CategoryIcon name={cat.icon} size={16} />}
                  {cat.name}
                </button>
              );
            })}
            {allCategories.length > CATS_LIMIT && (
              <button
                type="button"
                onClick={() => setShowMoreCats(v => !v)}
                className="gchip border-transparent text-[var(--primary)] hover:text-[var(--primary)]"
                aria-expanded={showMoreCats}
              >
                {showMoreCats
                  ? <><ChevronUp size={16} /> Show less</>
                  : <><ChevronDown size={16} /> {allCategories.length - CATS_LIMIT} more</>}
              </button>
            )}
          </div>
        </section>
      )}

      {/* ── Home rails — only on the default, unfiltered view (mirrors
          feed_screen.dart's rails-vs-resultsMode split on mobile) ── */}
      {showRails && (
        <>
          <SuggestedRail offers={allOffers} loading={loading && allOffers.length === 0} />
          <FlashRail lat={lat || 13.0827} lng={lng || 80.2707} />
        </>
      )}

      {/* ── Results card: header, filter toolbar, results ── */}
      <section aria-label="Offers" className="sm:rounded-xl sm:border sm:border-[var(--border)] sm:bg-[var(--surface)] -mx-4 sm:mx-0">
        {/* Header */}
        <div className="flex items-center gap-2 px-4 pt-3 sm:pt-4 pb-2 border-t sm:border-t-0 border-[var(--border)]">
          {activeCategory && (
            <button
              type="button"
              onClick={() => { setActiveCategory(null); setPage(1); }}
              className="console-icon-btn !w-8 !h-8 -ml-1"
              aria-label="Back to all categories"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          <div className="flex-1 min-w-0 flex items-baseline gap-2">
            <h2 className="gsection-title truncate">{resultTitle}</h2>
            <span className="text-sm text-[var(--text-secondary)] flex-shrink-0">
              {totalOffers.toLocaleString()} {totalOffers === 1 ? 'offer' : 'offers'}
            </span>
          </div>
          {search && (
            <button type="button" onClick={clearSearch} className="gchip gchip-sm">
              <X size={14} /> Clear search
            </button>
          )}

          {/* View: M3 outlined segmented button */}
          <div role="group" aria-label="View" className="flex-shrink-0 inline-flex h-8 rounded-full border border-[var(--outline)] overflow-hidden divide-x divide-[var(--outline)]">
            {([
              { key: 'grid', icon: LayoutGrid, label: 'Card view' },
              { key: 'list', icon: List, label: 'List view' },
            ] as const).map(({ key, icon: Icon, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewMode(key)}
                aria-pressed={viewMode === key}
                title={label}
                aria-label={label}
                className={`w-10 flex items-center justify-center transition-colors ${
                  viewMode === key
                    ? 'bg-[var(--console-nav-active-bg)] text-[var(--console-nav-active-fg)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--state-hover)]'
                }`}
              >
                <Icon size={16} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('/map')}
              title="Map view"
              aria-label="Map view"
              className="w-10 flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--state-hover)] transition-colors"
            >
              <MapIcon size={16} />
            </button>
          </div>
        </div>

        {/* Filter toolbar */}
        <div className="flex items-center gap-2 px-4 pb-3 border-b border-[var(--border)] overflow-x-auto scrollbar-hide">
          {FILTER_TABS.map(({ key, label, icon: Icon }) => {
            const on = activeFilter === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => { setActiveFilter(key); setPage(1); }}
                className={`gchip ${on ? 'selected' : ''}`}
              >
                {on ? <Check size={16} /> : <Icon size={16} />} {label}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={openNow}
            onClick={() => { setOpenNow(!openNow); setPage(1); }}
            className={`gchip ${openNow ? 'selected' : ''}`}
          >
            {openNow ? <Check size={16} /> : <Clock size={16} />} Open now
          </button>
          <NearbyDropdown radius={nearbyRadius} onChange={(r) => { setNearbyRadius(r); setPage(1); }} />

          <div className="relative ml-auto flex-shrink-0" ref={sortRef}>
            <button
              type="button"
              onClick={() => setSortOpen(!sortOpen)}
              aria-haspopup="menu"
              aria-expanded={sortOpen}
              className={`gchip ${sortKey !== 'default' ? 'selected' : ''}`}
            >
              <ArrowUpDown size={16} />
              <span>{currentSort.label}</span>
              <ChevronDown size={16} className={`transition-transform ${sortOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
        {/* Sort menu lives outside the scrolling toolbar so it isn't clipped */}
        {sortOpen && (
          <div className="relative">
            <div ref={sortMenuRef} className="console-menu absolute right-4 top-1 w-56" role="menu">
              <div className="console-menu-label">Sort by</div>
              {SORT_OPTIONS.map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sortKey === opt.key}
                  onClick={() => { setSortKey(opt.key); setSortOpen(false); setPage(1); }}
                  className="console-menu-item"
                >
                  <span className="flex-1">{opt.label}</span>
                  {sortKey === opt.key && <Check size={16} className="!text-[var(--primary)]" />}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={viewMode === 'list' ? '' : 'p-4'}>
          {/* ── Loading skeletons ── */}
          {loading && viewMode === 'grid' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4" aria-busy="true" aria-label="Loading offers">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="rounded-xl border border-[var(--border)] overflow-hidden">
                  <div className="skeleton !rounded-none aspect-[4/3]" />
                  <div className="p-3 space-y-2">
                    <div className="skeleton h-3 w-1/3" />
                    <div className="skeleton h-4 w-4/5" />
                    <div className="skeleton h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {loading && viewMode === 'list' && (
            <div className="divide-y divide-[var(--border)]" aria-busy="true" aria-label="Loading offers">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="px-4 py-3 flex items-center gap-4">
                  <div className="skeleton w-16 h-16 sm:w-20 sm:h-20 !rounded-lg flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3 w-1/4" />
                    <div className="skeleton h-4 w-3/4" />
                    <div className="skeleton h-3 w-1/2" />
                  </div>
                  <div className="skeleton h-6 w-14 flex-shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* ── Empty state ── */}
          {!loading && pagedOffers.length === 0 && (
            <EmptyState
              icon={<SearchX size={28} className="text-[var(--text-secondary)]" />}
              title="No offers found"
              description={search ? `No results for “${search}”.` : 'No offers match your current filters.'}
              action={
                (activeCategory || search) ? (
                  <button type="button" className="btn btn-secondary btn-sm"
                    onClick={() => { setActiveCategory(null); clearSearch(); }}>
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          )}

          {/* ── Card grid ── */}
          {!loading && pagedOffers.length > 0 && viewMode === 'grid' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {pagedOffers.map((offer: Offer, i: number) => (
                <OfferCard key={offer.id} offer={offer} index={i} />
              ))}
            </div>
          )}

          {/* ── List (Google list rows) ── */}
          {!loading && pagedOffers.length > 0 && viewMode === 'list' && (
            <ul className="divide-y divide-[var(--border)]">
              {pagedOffers.map((offer: Offer) => {
                const discount = Math.round(offer.discountPercent ?? 0);
                const expiry   = timeLeft(offer.validUntil);
                const isFlash  = discount >= 40;
                return (
                  <li key={offer.id}>
                    <Link to={`/offer/${offer.id}`}
                      className="flex items-center gap-3 sm:gap-4 px-4 py-3 hover:bg-[var(--state-hover)] transition-colors">

                      {/* Thumbnail */}
                      <div className="w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 overflow-hidden bg-[var(--surface-2)] rounded-lg">
                        {(offer.imageUrl || offer.bannerUrl) ? (
                          <img
                            src={offer.imageUrl || offer.bannerUrl}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                            <Tag size={22} />
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          {offer.category && (
                            <span className="badge badge-neutral text-[11px] capitalize">{offer.category}</span>
                          )}
                          {isFlash && (
                            <span className="badge badge-warning text-[11px]"><Flame size={11} /> Hot</span>
                          )}
                          {offer.isFeatured && (
                            <span className="badge badge-accent text-[11px]">Featured</span>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-medium text-[var(--text)] line-clamp-1">
                          {offer.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 flex items-center gap-1 min-w-0">
                          {offer.vendorCity && <><MapPin size={12} className="flex-shrink-0" /> <span className="truncate">{offer.vendorCity} · {offer.businessName}</span></>}
                          {!offer.vendorCity && <span className="truncate">{offer.businessName}</span>}
                        </p>
                        <div className="hidden sm:flex items-center gap-4 mt-1 text-xs text-[var(--text-secondary)]">
                          {(offer.views ?? 0) > 0 && (
                            <span className="flex items-center gap-1"><Eye size={13} /> {offer.views?.toLocaleString()}</span>
                          )}
                          {(offer.saves ?? 0) > 0 && (
                            <span className="flex items-center gap-1"><Bookmark size={13} /> {offer.saves}</span>
                          )}
                          {expiry && (
                            <span className={`flex items-center gap-1 ${expiry === 'Expired' ? 'text-[var(--danger)]' : 'text-[var(--warning)]'}`}>
                              <Clock size={13} /> {expiry}
                            </span>
                          )}
                          {offer.couponCode && (
                            <span className="font-mono text-[11px] font-medium text-[var(--text)] bg-[var(--surface-2)] px-1.5 py-0.5 rounded">
                              {offer.couponCode}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Price */}
                      <div className="flex flex-col items-end gap-1 flex-shrink-0 text-right">
                        {discount > 0 && (
                          <span className="badge badge-primary text-xs sm:text-sm">{discount}% off</span>
                        )}
                        {(offer.offerPrice ?? 0) > 0 && (
                          <span className="text-sm sm:text-base font-medium text-[var(--text)]">₹{(offer.offerPrice ?? 0).toLocaleString()}</span>
                        )}
                        {(offer.originalPrice ?? 0) > 0 && (
                          <span className="text-xs text-[var(--text-muted)] line-through">₹{(offer.originalPrice ?? 0).toLocaleString()}</span>
                        )}
                      </div>
                      <ChevronRight size={18} className="hidden sm:block flex-shrink-0 text-[var(--text-muted)]" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1 px-4 py-4 border-t border-[var(--border)]">
            <button type="button" onClick={() => goToPage(page - 1)} disabled={page === 1}
              className="btn btn-ghost btn-sm text-[var(--primary)] disabled:text-[var(--text-disabled)]">
              <ChevronLeft size={16} /> Previous
            </button>
            {pageItems.map((p, i) =>
              p === '...' ? (
                <span key={`ellipsis-${i}`} className="w-9 text-center text-[var(--text-secondary)]">…</span>
              ) : (
                <button key={p} type="button" onClick={() => goToPage(p as number)}
                  aria-current={p === page ? 'page' : undefined}
                  className={`w-9 h-9 rounded-full text-sm transition-colors ${
                    p === page
                      ? 'bg-[var(--console-nav-active-bg)] text-[var(--console-nav-active-fg)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--state-hover)]'
                  }`}>{p}</button>
              )
            )}
            <button type="button" onClick={() => goToPage(page + 1)} disabled={page === totalPages}
              className="btn btn-ghost btn-sm text-[var(--primary)] disabled:text-[var(--text-disabled)]">
              Next <ChevronRight size={16} />
            </button>
          </nav>
        )}
      </section>

      </div>
    </PullToRefresh>
  );
}
