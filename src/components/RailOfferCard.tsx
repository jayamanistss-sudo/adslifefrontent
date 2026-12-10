import { useNavigate } from 'react-router-dom';
import { Tag, Globe } from 'lucide-react';
import type { Offer } from '../types';

interface Props {
  readonly offer: Offer;
  readonly small?: boolean;
}

/** Compact card for a horizontal-scrolling rail (Suggested For You, Flash Sale) — a lighter-weight sibling to OfferCard, which is sized for the main grid. */
export default function RailOfferCard({ offer, small = false }: Props) {
  const navigate = useNavigate();
  const width = small ? 156 : 184;
  const discount = Math.round(offer.discountPercent ?? 0);

  return (
    <button
      type="button"
      onClick={() => navigate(`/offer/${offer.id}`)}
      className="card card-hover text-left flex-shrink-0 overflow-hidden flex flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
      style={{ width }}
    >
      <div className="relative bg-[var(--surface-2)] w-full" style={{ height: small ? 100 : 120 }}>
        {offer.imageUrl ? (
          <img src={offer.imageUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]"><Tag size={22} /></div>
        )}
        {discount > 0 && (
          <span className="absolute top-2 left-2 inline-flex items-center h-5 px-1.5 rounded-md text-[11px] font-medium bg-[var(--primary)] text-[var(--on-primary)]">
            {discount}% off
          </span>
        )}
      </div>
      <div className="p-3 flex-1 flex flex-col gap-0.5 w-full">
        <h3 className="text-[0.8125rem] font-medium text-[var(--text)] line-clamp-2 leading-snug">{offer.title}</h3>
        {offer.businessName && (
          <p className="text-xs text-[var(--text-secondary)] truncate">{offer.businessName}</p>
        )}
        {offer.source === 'web' && (
          <span className="tone-gray self-start inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium">
            <Globe size={9} /> Found online
          </span>
        )}
        {(offer.offerPrice || offer.originalPrice) ? (
          <div className="flex items-baseline gap-1.5 mt-auto pt-1">
            {offer.offerPrice != null && offer.offerPrice > 0 && (
              <span className="text-sm font-medium text-[var(--text)]">₹{offer.offerPrice}</span>
            )}
            {offer.originalPrice != null && offer.offerPrice !== offer.originalPrice && (
              <span className="text-xs text-[var(--text-muted)] line-through">₹{offer.originalPrice}</span>
            )}
          </div>
        ) : null}
      </div>
    </button>
  );
}
