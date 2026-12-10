import { memo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Bookmark, Eye, Heart, Play, Pause, BadgeCheck, ShieldCheck, Flame, Tag, Globe } from 'lucide-react';
import type { Offer } from '../types';
import { useUserStore } from '../store/useUserStore';
import { useSavedStore } from '../store/useSavedStore';
import { api, endpoints } from '../utils/api';

interface Props {
  readonly offer: Offer;
  readonly onSave?: () => void;
  readonly index?: number;
}

function timeLeft(until?: string): string {
  if (!until) return '';
  const diff = new Date(until).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const days = Math.floor(diff / 86400000);
  if (days > 1) return `${days}d left`;
  const hrs = Math.floor(diff / 3600000);
  return hrs > 0 ? `${hrs}h left` : 'Ending soon';
}

const CATEGORY_FALLBACK: Record<string, string> = {
  food: '🍽️', electronics: '📱', fashion: '👗',
  fitness: '💪', beauty: '💄', grocery: '🛒',
  education: '🎓', health: '❤️', home: '🏠',
  automotive: '🚗', gifting: '🎁', salon: '✂️',
};

function OfferCard({ offer, onSave }: Props) {
  const { user } = useUserStore();
  const { isSaved, save, unsave } = useSavedStore();
  const navigate = useNavigate();

  const [videoPlaying, setVideoPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const saved = isSaved(offer.id);

  const handleCardClick = () => {
    if (videoPlaying) return;
    if (user) api.post(endpoints.interaction, { offer_id: offer.id, action: 'click' }).catch(() => {});
    navigate(`/offer/${offer.id}`);
  };

  const handleSave = async (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (!user) { navigate('/login'); return; }
    if (saved) { await unsave(offer.id); } else { await save(offer.id); onSave?.(); }
  };

  const toggleVideo = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (videoPlaying) { vid.pause(); setVideoPlaying(false); } else { vid.play(); setVideoPlaying(true); }
  };

  const tl         = timeLeft(offer.validUntil);
  const isHot      = (offer.views ?? 0) > 50 || (offer.discountPercent ?? 0) >= 40;
  const hasVideo   = !!offer.videoUrl;
  const discount   = offer.discountPercent ?? 0;
  const savings    = (offer.originalPrice ?? 0) > 0 && (offer.offerPrice ?? 0) > 0
    ? Math.round(offer.originalPrice! - offer.offerPrice!) : 0;
  const isExpiring = tl === 'Ending soon' || tl === 'Expired';

  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={offer.title}
      className="card card-hover relative overflow-hidden cursor-pointer group h-full flex flex-col p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) handleCardClick(); }}
    >
      {/* Image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--surface-2)]">
        {hasVideo && videoPlaying ? (
          <video
            ref={videoRef}
            src={offer.videoUrl}
            className="w-full h-full object-cover"
            autoPlay playsInline
            onEnded={() => setVideoPlaying(false)}
          />
        ) : offer.bannerUrl || offer.imageUrl ? (
          <img
            src={offer.bannerUrl || offer.imageUrl}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover"
            onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-4xl opacity-50" aria-hidden>{CATEGORY_FALLBACK[offer.category ?? ''] ?? '🏷️'}</span>
          </div>
        )}

        {hasVideo && (
          <button type="button" onClick={toggleVideo} aria-label={videoPlaying ? 'Pause video' : 'Play video'}
            className="absolute inset-0 flex items-center justify-center group/vid">
            <span className={`w-10 h-10 rounded-full flex items-center justify-center bg-black/60 text-white transition-opacity ${
              videoPlaying ? 'opacity-0 group-hover/vid:opacity-100' : ''
            }`}>
              {videoPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
            </span>
          </button>
        )}

        {/* Badges */}
        {!videoPlaying && (discount > 0 || isHot) && (
          <div className="absolute top-2 left-2 z-10 flex flex-wrap items-center gap-1">
            {discount > 0 && (
              <span className="inline-flex items-center h-6 px-2 rounded-md text-[11px] sm:text-xs font-medium bg-[var(--primary)] text-[var(--on-primary)]">
                {discount}% off
              </span>
            )}
            {isHot && (
              <span className="inline-flex items-center gap-0.5 h-6 px-1.5 sm:px-2 rounded-md text-[11px] sm:text-xs font-medium bg-[var(--surface)] text-[var(--danger)]">
                <Flame size={12} /> Hot
              </span>
            )}
          </div>
        )}

        {/* Save button */}
        <button
          type="button"
          onClick={handleSave}
          aria-label={saved ? 'Remove from saved' : 'Save offer'}
          aria-pressed={saved}
          className={`absolute top-1.5 right-1.5 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center bg-[var(--surface)] shadow-[var(--elev-1)] transition-colors ${
            saved ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
          }`}
        >
          <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Content */}
      <div className="p-3 sm:p-4 flex-grow flex flex-col">

        {/* Business row */}
        <div className="flex items-center gap-2 mb-1.5 min-w-0">
          {offer.vendorLogo ? (
            <img src={offer.vendorLogo} alt="" loading="lazy" className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover flex-shrink-0" />
          ) : (
            <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full tone-orange flex items-center justify-center flex-shrink-0 text-[10px] sm:text-[11px] font-medium">
              {offer.businessName?.[0]?.toUpperCase()}
            </span>
          )}
          <span className="text-xs text-[var(--text-secondary)] truncate">{offer.businessName}</span>
          {offer.vendorBadgeTier && offer.vendorBadgeTier !== 'none' && (
            <span title={offer.vendorBadgeTier === 'premium' ? 'Premium verified' : 'Verified'} className="flex-shrink-0 -ml-1">
              <BadgeCheck size={14} style={{ color: offer.vendorBadgeTier === 'premium' ? 'var(--warning)' : '#1A73E8' }} />
            </span>
          )}
          {offer.source === 'web' && (
            <span title="Found on the shop's own website by AdsLife. Confirm with the shop before visiting."
              className="tone-gray inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-medium flex-shrink-0 ml-auto">
              <Globe size={10} /> Found online
            </span>
          )}
          {offer.isFeatured && offer.source !== 'web' && (
            <span className="badge badge-accent text-[11px] flex-shrink-0 ml-auto hidden sm:inline-flex">
              <ShieldCheck size={11} /> Trusted
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="text-[0.8125rem] sm:text-[0.9375rem] font-medium text-[var(--text)] leading-snug mb-2 line-clamp-2">
          {offer.title}
        </h3>

        {/* Price */}
        {(offer.offerPrice ?? 0) > 0 ? (
          <div className="flex items-baseline gap-1.5 sm:gap-2 mb-2 flex-wrap">
            <span className="text-base sm:text-lg font-medium text-[var(--text)] leading-none">₹{offer.offerPrice}</span>
            {(offer.originalPrice ?? 0) > 0 && (
              <span className="text-xs sm:text-sm text-[var(--text-muted)] line-through leading-none">₹{offer.originalPrice}</span>
            )}
            {savings > 0 && (
              <span className="text-xs text-[var(--accent)] font-medium hidden sm:inline">Save ₹{savings}</span>
            )}
          </div>
        ) : offer.couponCode ? (
          <div className="mb-2">
            <span className="inline-flex items-center gap-1 bg-[var(--surface-2)] px-2 py-0.5 rounded-md text-xs font-mono font-medium text-[var(--text)]">
              <Tag size={12} className="text-[var(--text-secondary)]" /> {offer.couponCode}
            </span>
          </div>
        ) : null}

        {/* Meta row */}
        <div className="mt-auto pt-2 flex items-center gap-3 text-[11px] sm:text-xs text-[var(--text-secondary)] min-w-0">
          <span className="flex items-center gap-1 min-w-0">
            <MapPin size={12} className="flex-shrink-0" />
            <span className="truncate">{offer.vendorCity || 'Nearby'}</span>
          </span>
          <span className="flex items-center gap-1 flex-shrink-0" title="Views">
            <Eye size={12} /> {offer.views ?? 0}
          </span>
          <span className="hidden sm:flex items-center gap-1 flex-shrink-0" title="Saves">
            <Heart size={12} /> {offer.saves ?? 0}
          </span>
          {tl && (
            <span className="flex items-center gap-1 flex-shrink-0 ml-auto" title="Ends"
              style={{ color: isExpiring ? 'var(--danger)' : undefined }}>
              <Clock size={12} /> {tl}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// The feed grid renders many of these at once; unrelated Feed state changes
// (sort dropdown open/close, view-mode toggle) shouldn't re-render every
// card, only the ones whose own offer/index actually changed.
export default memo(OfferCard);
