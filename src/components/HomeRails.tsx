import { useState, useEffect } from 'react';
import { Zap, Sparkles, Timer } from 'lucide-react';
import type { Offer } from '../types';
import { api, endpoints } from '../utils/api';
import { useUserStore } from '../store/useUserStore';
import { useLocaleStore } from '../store/useLocaleStore';
import { t } from '../i18n/translate';
import RailOfferCard from './RailOfferCard';

function RailSkeleton({ small = false }: { readonly small?: boolean }) {
  return (
    <div className="flex gap-3 overflow-hidden">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="skeleton flex-shrink-0 !rounded-xl" style={{ width: small ? 156 : 184, height: small ? 176 : 204 }} />
      ))}
    </div>
  );
}

function useFlashCountdown(soonest: Date | null) {
  const [label, setLabel] = useState('');
  useEffect(() => {
    if (!soonest) { setLabel(''); return; }
    const update = () => {
      const diff = soonest.getTime() - Date.now();
      if (diff <= 0) { setLabel(''); return; }
      const days = Math.floor(diff / 86400000);
      if (days >= 2) { setLabel(`${days}d`); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setLabel(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [soonest]);
  return label;
}

/** "Suggested For You" — re-ranks offers already fetched for the main feed by
 * their server-computed relevance score, mirroring feed_screen.dart's
 * _SuggestedRail on mobile. No extra network call. */
function SuggestedRail({ offers, loading }: { readonly offers: Offer[]; readonly loading: boolean }) {
  const { locale } = useLocaleStore();
  if (loading) {
    return (
      <div className="mb-6">
        <h2 className="gsection-title mb-3 flex items-center gap-2"><Sparkles size={18} className="text-[var(--primary)]" /> {t('Suggested For You', locale)}</h2>
        <RailSkeleton />
      </div>
    );
  }
  if (offers.length < 3) return null;
  const ranked = [...offers].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 10);
  return (
    <div className="mb-6">
      <h2 className="gsection-title mb-3 flex items-center gap-2"><Sparkles size={18} className="text-[var(--primary)]" /> {t('Suggested For You', locale)}</h2>
      <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
        {ranked.map((o) => <RailOfferCard key={o.id} offer={o} />)}
      </div>
    </div>
  );
}

/** "Flash Sale" — a dedicated fetch with filter=flash (the same server-side
 * quick-filter the "Flash Sales" tab already uses), plus a live countdown to
 * the soonest-expiring deal in the rail. Mirrors mobile's _FlashRail. */
function FlashRail({ lat, lng }: { readonly lat: number; readonly lng: number }) {
  const { user } = useUserStore();
  const { locale } = useLocaleStore();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const req = user
      ? api.get(endpoints.feed(user.id, lat, lng, 1, 10, '', '', 0, 'flash', ''))
      : api.get(endpoints.trending('', 1, 10, '', lat, lng, '', 0, 'flash', ''));
    req.then((r) => {
      if (cancelled) return;
      if (r.data.success) setOffers((r.data.data ?? []).map(mapRailOffer));
    }).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, lat, lng]);

  const soonest = offers.reduce<Date | null>((acc, o) => {
    if (!o.validUntil) return acc;
    const d = new Date(o.validUntil);
    if (d.getTime() <= Date.now()) return acc;
    return !acc || d < acc ? d : acc;
  }, null);
  const countdown = useFlashCountdown(soonest);

  if (loading) {
    return (
      <div className="mb-6">
        <h2 className="gsection-title mb-3 flex items-center gap-2"><Zap size={18} className="text-[var(--warning)]" /> {t('Flash Sale', locale)}</h2>
        <RailSkeleton small />
      </div>
    );
  }
  if (offers.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="gsection-title flex items-center gap-2"><Zap size={18} className="text-[var(--warning)]" /> {t('Flash Sale', locale)}</h2>
        {countdown && (
          <span className="tone-amber inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium tabular-nums">
            <Timer size={14} /> {t('Ends in', locale)} {countdown}
          </span>
        )}
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
        {offers.map((o) => <RailOfferCard key={o.id} offer={o} small />)}
      </div>
    </div>
  );
}

// Same shape Feed.tsx's mapApiOffer produces — kept local since only the
// rails need it and importing Feed.tsx's internal mapper would be a
// circular-ish coupling for a one-function helper.
function mapRailOffer(o: any): Offer {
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
    score: o.score !== undefined ? Number.parseFloat(o.score) : undefined,
    source: o.source === 'web' ? 'web' : 'vendor',
  };
}

export { SuggestedRail, FlashRail };
