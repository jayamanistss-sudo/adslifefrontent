import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Tag, Pencil,
  Eye, MousePointer, Bookmark, Star,
  ArrowUpRight, ArrowDownRight, Minus, Image, LifeBuoy,
  Layers, RefreshCw, Store, CheckCircle2, XCircle, Clock,
  QrCode, Download, Repeat, Users2, Copy, Share2, Check, ScanLine,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import { ErrorState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { api, endpoints } from '../../utils/api';
import TelegramAssistantCard from '../../components/TelegramAssistantCard';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar,
} from 'recharts';

interface DashboardData {
  vendor: {
    id: number; business_name: string; city: string; status: string;
    logo_url: string; total_followers: number; total_reviews: number; avg_rating: number;
    subscription_plan: string; plan_name: string; plan_max_offers: number;
    plan_expires_at: string | null;
  };
  stats: {
    impressions: number; clicks: number; saves: number; engagement_rate: number;
    impressions_trend: string; clicks_trend: string;
    saves_trend: string; engagement_trend: string;
    revenue_this_month: number; redemptions_this_month: number; revenue_trend: string;
    unique_customers: number; repeat_customers: number; repeat_customer_rate: number;
  };
  top_repeat_customers: Array<{ name: string; visits: number }>;
  offers: {
    total: number; active: number; inactive: number; expired: number;
    total_views: number; total_clicks: number; total_saves: number; total_redemptions: number;
  };
  recent_offers: Array<{
    id: number; title: string; category: string; discount_percent: number;
    views: number; clicks: number; saves: number;
    is_active: string | number; valid_until: string | null;
    current_redemptions: number; max_redemptions: number;
  }>;
  peak_hours: number[];
  daily_trend: Array<{ stat_date: string; impressions: number; clicks: number; saves: number }>;
  locked: {
    view_count: boolean; click_count: boolean; save_count: boolean;
    redeemed_count: boolean; subscriber_count: boolean;
    analytics_views_graph: boolean; engagement: boolean; review_access: boolean;
  };
}

function TrendIcon({ trend }: { trend: string }) {
  if (trend.startsWith('+') && trend !== '+0%') return <ArrowUpRight size={12} className="text-emerald-600" />;
  if (trend.startsWith('-')) return <ArrowDownRight size={12} className="text-red-500" />;
  return <Minus size={12} className="text-[var(--text-muted)]" />;
}

// Neither review count nor the full subscriber list had a click-to-drill-down
// before — the dashboard only ever showed a top-5 preview of each.
function FollowersModal({ vendorId, onClose }: { readonly vendorId: number; readonly onClose: () => void }) {
  const [rows, setRows] = useState<Array<{ id: number; name: string; avatar_url: string | null; city: string; followed_at: string }>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = (p: number) => {
    setLoading(true);
    api.get(endpoints.vendorFollowers(vendorId, 20, p)).then((r) => {
      if (r.data.success) {
        setRows((prev) => p === 1 ? r.data.data.followers : [...prev, ...r.data.data.followers]);
        setTotal(r.data.data.total);
        setPage(p);
      }
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(1); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal title="Followers" onClose={onClose} maxWidth="max-w-lg">
      {loading && rows.length === 0 ? (
        <div className="space-y-2">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-12 rounded-xl" />)}</div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] text-center py-8">No followers yet</p>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto">
          {rows.map((f) => (
            <div key={f.id} className="flex items-center gap-3 p-2.5 bg-[var(--surface-2)] rounded-xl">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary font-bold text-sm overflow-hidden">
                {f.avatar_url ? <img src={f.avatar_url} alt="" className="w-full h-full object-cover" /> : f.name?.[0]?.toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--text)] truncate">{f.name}</p>
                <p className="text-xs text-[var(--text-muted)] truncate">{f.city || '—'}</p>
              </div>
              <span className="text-[11px] text-[var(--text-muted)] flex-shrink-0">
                {new Date(f.followed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
            </div>
          ))}
          {total > rows.length && (
            <button onClick={() => load(page + 1)} disabled={loading} className="w-full text-sm text-[var(--primary)] font-medium py-2 hover:bg-[var(--surface-2)] rounded-xl transition-colors">
              {loading ? 'Loading…' : 'Load more'}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}

function ReviewsModal({ onClose }: { readonly onClose: () => void }) {
  const [rows, setRows] = useState<Array<{ id: number; rating: number; comment: string | null; createdAt: string; userName: string; offerTitle: string }>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = (p: number) => {
    setLoading(true);
    api.get(endpoints.vendorReviews(p)).then((r) => {
      if (r.data.success) {
        setRows((prev) => p === 1 ? r.data.data : [...prev, ...r.data.data]);
        setTotal(r.data.total ?? 0);
        setPage(p);
      }
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(1); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal title="Reviews" onClose={onClose} maxWidth="max-w-lg">
      {loading && rows.length === 0 ? (
        <div className="space-y-2">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-14 rounded-xl" />)}</div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] text-center py-8">No reviews yet</p>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto">
          {rows.map((r) => (
            <div key={r.id} className="p-2.5 bg-[var(--surface-2)] rounded-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[var(--text)] truncate">{r.userName}</span>
                <div className="flex gap-0.5 flex-shrink-0">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} size={11} className={s <= r.rating ? 'text-amber-400 fill-amber-400' : 'text-[var(--border)]'} />
                  ))}
                </div>
              </div>
              {r.offerTitle && <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">on "{r.offerTitle}"</p>}
              {r.comment && <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed line-clamp-2">{r.comment}</p>}
            </div>
          ))}
          {total > rows.length && (
            <button onClick={() => load(page + 1)} disabled={loading} className="w-full text-sm text-[var(--primary)] font-medium py-2 hover:bg-[var(--surface-2)] rounded-xl transition-colors">
              {loading ? 'Loading…' : 'Load more'}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}

function trendColor(trend: string) {
  if (trend.startsWith('+') && trend !== '+0%') return 'text-[var(--accent)]';
  if (trend.startsWith('-')) return 'text-[var(--danger)]';
  return 'text-[var(--text-muted)]';
}

function planDaysLeft(planExpiresAt: string | null): { days: number; expired: boolean } | null {
  if (!planExpiresAt) return null;
  const diffMs = new Date(planExpiresAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  return { days: Math.abs(Math.ceil(diffMs / 86400000)), expired: diffMs <= 0 };
}

function offerExpiry(validUntil: string | null): { label: string; tone: 'muted' | 'warn' | 'expired' } | null {
  if (!validUntil) return null;
  const diffMs = new Date(validUntil).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) return { label: 'Expired', tone: 'expired' };
  const days = Math.ceil(diffMs / 86400000);
  if (days === 1) return { label: 'Expires today', tone: 'warn' };
  if (days <= 3) return { label: `Expires in ${days}d`, tone: 'warn' };
  return { label: `Expires in ${days}d`, tone: 'muted' };
}

function ShopQrModal({ vendorId, businessName, onClose }: { readonly vendorId: number; readonly businessName: string; readonly onClose: () => void }) {
  const shopUrl = `https://adslife.in/shop/${vendorId}`;

  // The AdsLife logo + name are baked into the exported PNG itself (not
  // just shown in the modal) — a printed or shared copy of this QR should
  // still be self-explanatory about which app to scan it with.
  const download = () => {
    const svg = document.getElementById('shop-qr-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const qrImg = new window.Image();
    const logoImg = new window.Image();
    const qrSize = 512;
    const pad = 48;
    const headerH = 90;
    const footerH = 70;
    const canvas = document.createElement('canvas');
    canvas.width = qrSize + pad * 2;
    canvas.height = qrSize + pad * 2 + headerH + footerH;

    let logoLoaded = false, qrLoaded = false;
    const tryRender = () => {
      if (!logoLoaded || !qrLoaded) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Header: logo + "AdsLife"
      const logoSize = 44;
      ctx.drawImage(logoImg, pad, pad, logoSize, logoSize);
      // Canvas 2D context can't resolve CSS custom properties, so this stays
      // a literal hex — kept in sync with --primary in index.css by hand.
      ctx.fillStyle = '#FF5500';
      ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('AdsLife', pad + logoSize + 12, pad + logoSize / 2);

      // QR code
      ctx.drawImage(qrImg, pad, pad + headerH, qrSize, qrSize);

      // Footer: business name
      ctx.fillStyle = '#1E293B';
      ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(businessName, canvas.width / 2, pad + headerH + qrSize + footerH / 2);

      const link = document.createElement('a');
      link.download = `${businessName.replace(/\s+/g, '-').toLowerCase()}-qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    // Only onload was wired — if either image ever failed to load,
    // tryRender() would simply never fire and "Download" would silently do
    // nothing, with no indication to the vendor that anything went wrong.
    logoImg.onload = () => { logoLoaded = true; tryRender(); };
    qrImg.onload = () => { qrLoaded = true; tryRender(); };
    logoImg.onerror = () => toast.error('Could not generate the QR image — try again');
    qrImg.onerror = () => toast.error('Could not generate the QR image — try again');
    logoImg.src = '/adslife-logo.svg';
    qrImg.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  return (
    <Modal
      onClose={onClose}
      maxWidth="max-w-sm"
      title={
        <span className="flex items-center gap-2">
          <img src="/adslife-logo.svg" alt="" className="w-5 h-5" />
          Your Shop QR
        </span>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-xs text-[var(--text-secondary)]">
          Print or display this at your shop — customers scan it in the AdsLife app to open your profile.
        </p>
        <div className="p-4 bg-white rounded-2xl border border-[var(--border)]">
          <QRCodeSVG id="shop-qr-svg" value={shopUrl} size={200} />
        </div>
        <p className="font-heading font-semibold text-sm text-[var(--text)]">{businessName}</p>
        <button onClick={download} className="btn btn-primary w-full">
          <Download size={16} /> Download QR
        </button>
      </div>
    </Modal>
  );
}

interface FollowersData {
  total: number; this_month: number; last_month: number; growth_pct: number;
  followers: Array<{ id: number; name: string; avatar_url: string | null; city: string; followed_at: string }>;
  locked: { subscriber_count: boolean; subscriber_details: boolean };
}

export default function VendorDashboard() {
  const [data, setData]           = useState<DashboardData | null>(null);
  const [followers, setFollowers] = useState<FollowersData | null>(null);
  const [loading, setLoading]     = useState(true);
  const [trendsReady, setTrendsReady] = useState(false);
  const [error, setError]         = useState('');
  const [showQr, setShowQr]       = useState(false);
  const [showFollowers, setShowFollowers] = useState(false);
  const [showReviews, setShowReviews]     = useState(false);
  const [referral, setReferral] = useState<{
    referral_code: string;
    referred: { name: string; coins_awarded: number | null; pro_days_awarded: number | null; joined_at: string }[];
  } | null>(null);
  const [refCopied, setRefCopied] = useState(false);

  const fetchDashboard = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    api.get(endpoints.vendorDashboard)
      .then((r) => {
        if (!r.data.success) {
          setError(r.data.error ?? 'Vendor profile not found');
          return;
        }
        const d = r.data.data as DashboardData;
        setData(d);
        setTrendsReady(true);
        setLoading(false);
        api.get(endpoints.vendorFollowers(d.vendor.id, 5))
          .then((fr) => { if (fr?.data?.success) setFollowers(fr.data.data); })
          .catch(() => {});
      })
      .catch((err) => setError(err?.response?.data?.error ?? 'Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchDashboard(); }, []);

  useEffect(() => {
    api.get(endpoints.referralMy).then((r) => {
      if (r.data.success) setReferral(r.data.data);
    }).catch(() => {});
  }, []);

  const copyReferralLink = () => {
    if (!referral) return;
    navigator.clipboard.writeText(referral.referral_code);
    setRefCopied(true);
    toast.success('Referral code copied!');
    setTimeout(() => setRefCopied(false), 2000);
  };

  const shareReferralLink = () => {
    if (!referral) return;
    const text = `Bring your business to AdsLife! Sign up, apply to become a vendor, and enter my code "${referral.referral_code}" during signup — I get free Pro days when you join. 🚀`;
    if (navigator.share) {
      navigator.share({ text }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      toast.success('Referral message copied!');
    }
  };


  if (loading) return (
    <div className="pb-6 max-w-6xxl">
      <BackButton to="/feed" label="Back to Feed" />
      <div className="page-header">
        <div className="skeleton h-8 w-48 rounded-xl" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card p-5">
            <div className="skeleton h-10 w-10 rounded-xl mb-3" />
            <div className="skeleton h-6 w-20 mb-1" />
            <div className="skeleton h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="skeleton h-48 rounded-2xl mb-6" />
      <div className="skeleton h-32 rounded-2xl" />
    </div>
  );

  if (error || !data) {
    const isNoVendor = (error || '').toLowerCase().includes('not found') || (error || '').toLowerCase().includes('profile');
    return (
      <div className="pb-6">
        <BackButton to="/feed" label="Back to Feed" />
        <ErrorState
          title={isNoVendor ? 'No vendor account yet' : 'Failed to load dashboard'}
          description={isNoVendor
            ? 'List your business on AdsLife to post offers, attract customers, and track analytics.'
            : (error || 'Something went wrong loading your dashboard.')
          }
          onRetry={isNoVendor ? undefined : () => fetchDashboard()}
        />
        {isNoVendor && (
          <div className="flex items-center justify-center gap-3 mt-2">
            <Link to="/become-vendor" className="btn btn-primary text-sm">
              <Store size={15} /> Apply as Vendor
            </Link>
            <Link to="/feed" className="btn btn-secondary text-sm">
              Back to Feed
            </Link>
          </div>
        )}
      </div>
    );
  }

  const s = data.stats;
  const o = data.offers;
  const v = data.vendor;

  const peakData = data.peak_hours.map((count, hr) => ({ hour: `${hr}h`, users: count }));

  const dailyData = data.daily_trend.map((d) => ({
    date: d.stat_date.slice(5),
    impressions: Number(d.impressions),
    clicks: Number(d.clicks),
    saves: Number(d.saves),
  }));

  const manageLinks = [
    { to: '/vendor/offers',       icon: Tag,       label: 'My offers',    tone: 'tone-green'  },
    { to: '/vendor/edit-profile', icon: Pencil,    label: 'Edit profile', tone: 'tone-blue'   },
    { to: '/vendor/banner-ads',   icon: Image,     label: 'Banner ad',    tone: 'tone-pink'   },
    { to: '/vendor/support',      icon: LifeBuoy,  label: 'Support',      tone: 'tone-cyan'   },
    { to: '/vendor/select-plan',  icon: Layers,    label: 'Select plan',  tone: 'tone-purple' },
    { to: '/vendor/renew-plan',   icon: RefreshCw, label: 'Renew plan',   tone: 'tone-green'  },
    { to: '/vendor/create-group-deal', icon: Users2, label: 'Group deal', tone: 'tone-orange' },
  ];

  return (
    <div className="pb-10">

      {/* ── Manage Quick Links — top bar ─────────────── */}
      <div className="mb-5">
        <h2 className="text-base font-medium text-[var(--text)] mb-3">Quick actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {manageLinks.map(({ to, icon: Icon, label, tone }) => (
            <Link key={to} to={to}
              className="card card-hover flex items-center gap-3 px-3 py-2.5 group">
              <div className={`tone ${tone} w-9 h-9 rounded-full`}>
                <Icon size={17} />
              </div>
              <span className="text-sm font-medium text-[var(--text)] leading-tight">{label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Verify in-store redemption code ──────────── */}
      <VerifyRedemptionCard />

      {/* ── Telegram assistant (hidden until the bot is configured) ── */}
      <TelegramAssistantCard />

      {/* ── Main content ─────────────────────────────── */}
      <div className="min-w-0">

      {/* ── Shop summary ────────────────────────────── */}
      <div className="card p-5 sm:p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-5">
          {/* Logo */}
          <div className="relative flex-shrink-0 self-start sm:self-center">
            {v.logo_url
              ? <img src={v.logo_url} alt="" className="w-14 h-14 rounded-full object-cover border border-[var(--border)]" />
              : <div className="w-14 h-14 rounded-full tone tone-orange font-medium text-xl">{v.business_name?.[0]}</div>
            }
            <span className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-[var(--surface)] ${v.status === 'approved' ? 'bg-[#1E8E3E]' : 'bg-[#F9AB00]'}`} />
          </div>
          {/* Info */}
          <div className="flex-1 min-w-0">
            <h1 className="text-[1.375rem] sm:text-2xl font-normal text-[var(--text)] leading-tight truncate">{v.business_name}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="text-sm text-[var(--text-secondary)]">{v.city}</span>
              <span className="badge badge-neutral capitalize">{v.plan_name || v.subscription_plan} plan</span>
              {(() => {
                const expiry = planDaysLeft(v.plan_expires_at);
                if (!expiry) return null;
                const soon = !expiry.expired && expiry.days <= 7;
                return (
                  <span className={`badge ${expiry.expired ? 'badge-danger' : soon ? 'badge-warning' : 'badge-neutral'}`}>
                    {expiry.expired ? `Plan expired ${expiry.days}d ago` : `${expiry.days}d left on plan`}
                  </span>
                );
              })()}
              <span className={`badge capitalize ${v.status === 'approved' ? 'badge-accent' : 'badge-warning'}`}>
                {v.status === 'approved' ? <CheckCircle2 size={12} /> : <Clock size={12} />}{v.status}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 self-start sm:self-center">
            <button onClick={() => setShowQr(true)} title="Show shop QR code" aria-label="Show shop QR code" className="btn btn-ghost btn-icon">
              <QrCode size={18} />
            </button>
            <button onClick={() => fetchDashboard(true)} title="Refresh" aria-label="Refresh dashboard" className="btn btn-ghost btn-icon">
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        {/* Revenue via AdsLife — the headline number: what you actually made,
            not just what got viewed. Never plan-gated, unlike the tiles
            below — this is the number that justifies paying at all. */}
        <div className="mb-4 rounded-xl p-4 sm:p-5 bg-[var(--accent-light)] flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="text-sm text-[var(--text-secondary)] mb-1">Revenue via AdsLife this month</div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-[2rem] leading-none font-normal text-[var(--accent)]">
                ₹{s.revenue_this_month.toLocaleString()}
              </span>
              <span className="text-sm text-[var(--text-secondary)]">
                from {s.redemptions_this_month} {s.redemptions_this_month === 1 ? 'redemption' : 'redemptions'}
              </span>
            </div>
          </div>
          {s.revenue_trend !== '—' && (
            <span className={`badge badge-neutral bg-[var(--surface)] ${trendColor(s.revenue_trend)}`}>
              <TrendIcon trend={s.revenue_trend} />{s.revenue_trend} vs last month
            </span>
          )}
        </div>

        {/* Metric tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Impressions', value: s.impressions.toLocaleString(), trend: s.impressions_trend, locked: data.locked.view_count },
            { label: 'Clicks',      value: s.clicks.toLocaleString(),      trend: s.clicks_trend,      locked: data.locked.click_count },
            { label: 'Saves',       value: s.saves.toLocaleString(),       trend: s.saves_trend,       locked: data.locked.save_count },
            { label: 'Engagement',  value: trendsReady ? `${s.engagement_rate}%` : '—', trend: s.engagement_trend, locked: data.locked.engagement },
          ].map(({ label, value, trend, locked }) => (
            <div key={label} className="relative rounded-xl border border-[var(--border)] p-4 overflow-hidden">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-[var(--text-secondary)]">{label}</span>
                {!locked && trendsReady && trend !== '—' && (
                  <span className={`text-xs font-medium flex items-center gap-0.5 ${trendColor(trend)}`}>
                    <TrendIcon trend={trend} />{trend}
                  </span>
                )}
              </div>
              <div
                className="text-[1.75rem] leading-9 font-normal text-[var(--text)]"
                style={locked ? { filter: 'blur(6px)', userSelect: 'none' } : undefined}
              >
                {value}
              </div>
              {locked && (
                <Link
                  to="/vendor/select-plan"
                  className="absolute inset-0 flex items-center justify-center bg-[var(--surface)]/60 hover:bg-[var(--surface)]/40 transition-colors"
                >
                  <span className="btn btn-primary btn-sm pointer-events-none">Upgrade</span>
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Repeat customers ─────────────────────────── */}
      {s.unique_customers > 0 && (
        <div className="card p-5 mb-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="tone tone-purple w-10 h-10 rounded-full">
              <Repeat size={18} />
            </div>
            <div>
              <div className="text-[var(--text-muted)] text-xs font-medium mb-0.5">Repeat customers</div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-normal text-[var(--text)]">{s.repeat_customers}</span>
                <span className="text-[var(--text-muted)] text-sm">
                  of {s.unique_customers} {s.unique_customers === 1 ? 'customer' : 'customers'} came back
                  {s.unique_customers > 0 ? ` (${s.repeat_customer_rate}%)` : ''}
                </span>
              </div>
            </div>
          </div>
          {data.top_repeat_customers.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.top_repeat_customers.slice(0, 5).map((c, i) => (
                <span key={i} className="text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)]">
                  {c.name?.trim() || 'Customer'} · {c.visits}x
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Refer a business ─────────────────────────── */}
      {referral && (
        <div className="card mb-6 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="tone tone-blue w-10 h-10 rounded-full">
            <Store size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-medium text-[var(--text)]">Refer a business</h3>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Know another business? Refer them — when they join AdsLife as a vendor, you get free Pro plan days.
            </p>
            {referral.referred.some((r) => r.pro_days_awarded) && (
              <p className="text-xs text-[var(--accent)] mt-1.5">
                🎉 +{referral.referred.reduce((sum, r) => sum + (r.pro_days_awarded ?? 0), 0)} Pro days earned from referrals
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 rounded-lg border border-[var(--border-strong)] pl-3 pr-1 h-9 font-mono font-medium tracking-widest text-sm text-[var(--text)]">
              {referral.referral_code}
              <button onClick={copyReferralLink} title="Copy code" aria-label="Copy referral code" className="btn btn-ghost btn-icon-sm">
                {refCopied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <button onClick={shareReferralLink} className="btn btn-secondary">
              <Share2 size={15} /> Share code
            </button>
          </div>
        </div>
      )}

      {/* ── Offers at a glance ───────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'Total offers',  value: o.total,             icon: Store,        tone: 'tone-gray' },
          { label: 'Active',        value: o.active,            icon: CheckCircle2, tone: 'tone-green' },
          { label: 'Inactive',      value: o.inactive,          icon: XCircle,      tone: 'tone-red' },
          { label: 'Redemptions',   value: o.total_redemptions, icon: Clock,        tone: 'tone-orange', locked: data.locked.redeemed_count },
          { label: 'Reviews',       value: v.total_reviews,     icon: Star,         tone: 'tone-amber', onClick: () => setShowReviews(true), locked: data.locked.review_access },
        ].map(({ label, value, icon: Icon, tone, onClick, locked }) => (
          <div
            key={label}
            className={`relative card p-4 overflow-hidden ${onClick && !locked ? 'card-hover cursor-pointer' : ''}`}
            onClick={locked ? undefined : onClick}
            role={onClick && !locked ? 'button' : undefined}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className={`tone ${tone} w-8 h-8 rounded-full`}>
                <Icon size={16} />
              </div>
              <span className="text-sm text-[var(--text-secondary)]">{label}</span>
            </div>
            <div className="text-[1.75rem] leading-9 font-normal text-[var(--text)]" style={locked ? { filter: 'blur(6px)', userSelect: 'none' } : undefined}>{value}</div>
            {onClick && !locked && <div className="text-xs text-[var(--primary)] font-medium mt-0.5">View all</div>}
            {locked && (
              <Link
                to="/vendor/select-plan"
                className="absolute inset-0 flex items-center justify-center bg-[var(--surface)]/60 hover:bg-[var(--surface)]/40 transition-colors"
              >
                <span className="btn btn-primary btn-sm pointer-events-none">Upgrade</span>
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* ── Charts row ───────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">

        {/* Daily trend */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-heading font-semibold text-[var(--text)] text-sm">Daily Performance</h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Last 14 days</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-[var(--text-muted)]">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1A73E8] inline-block" />Impressions</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[var(--primary)] inline-block" />Clicks</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#F9AB00] inline-block" />Saves</span>
            </div>
          </div>
          {data.locked.analytics_views_graph ? (
            <div className="h-44 flex flex-col items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
              <span>This chart isn't included in your current plan</span>
              <Link to="/vendor/select-plan" className="text-xs font-bold text-[var(--primary)] px-3 py-1.5 rounded-full border border-[var(--primary)]/30 hover:bg-[var(--primary)]/10 transition-colors">Upgrade to unlock</Link>
            </div>
          ) : dailyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={dailyData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '0.75rem', fontSize: '0.75rem' }} labelStyle={{ color: 'var(--text)' }} />
                <Bar dataKey="impressions" fill="#1A73E8" radius={[3, 3, 0, 0]} name="Impressions" />
                <Bar dataKey="clicks"      fill="var(--primary)" radius={[3, 3, 0, 0]} name="Clicks" />
                <Bar dataKey="saves"       fill="#F9AB00" radius={[3, 3, 0, 0]} name="Saves" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-44 flex items-center justify-center text-sm text-[var(--text-muted)]">No data yet</div>
          )}
        </div>

        {/* Peak hours */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-heading font-semibold text-[var(--text)] text-sm">Peak Hours</h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">When your audience is active</p>
            </div>
          </div>
          {peakData.some(p => p.users > 0) ? (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={peakData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="var(--primary)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} interval={3} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '0.75rem', fontSize: '0.75rem' }} labelStyle={{ color: 'var(--text)' }} />
                <Area type="monotone" dataKey="users" stroke="var(--primary)" fill="url(#areaGrad)" strokeWidth={2.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-44 flex items-center justify-center text-sm text-[var(--text-muted)]">No peak hour data yet</div>
          )}
        </div>
      </div>

      {/* ── Recent Offers + Followers row ──────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 mb-6">

        {/* Recent Offers — wider */}
        <div className="card p-0 overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
            <h3 className="font-heading font-semibold text-[var(--text)] text-sm">Recent Offers</h3>
            {data.offers.total > data.recent_offers.length && (
              <Link to="/vendor/offers" className="text-xs text-[var(--primary)] font-semibold hover:underline flex items-center gap-1">
                View all <ArrowUpRight size={12} />
              </Link>
            )}
          </div>
          {data.recent_offers.length > 0 ? (
            <div className="divide-y divide-[var(--border)]">
              {data.recent_offers.map((offer) => {
                const expiry = offerExpiry(offer.valid_until);
                return (
                  <div key={offer.id} className="flex items-center gap-3 px-5 py-3 hover:bg-[var(--surface-2)] transition-colors">
                    <div className={`w-2 h-8 rounded-full flex-shrink-0 ${Number(offer.is_active) ? 'bg-emerald-500' : 'bg-[var(--border-strong)]'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{offer.title}</p>
                      <p className="text-xs text-[var(--text-muted)] capitalize mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{offer.category} · <span className="text-emerald-600 font-semibold">{offer.discount_percent}% off</span></span>
                        {expiry && (
                          <span className={`inline-flex items-center gap-1 font-semibold normal-case ${
                            expiry.tone === 'expired' ? 'text-red-500' : expiry.tone === 'warn' ? 'text-amber-600' : 'text-[var(--text-muted)]'
                          }`}>
                            <Clock size={10} />{expiry.label}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0 text-xs text-[var(--text-muted)]">
                      <span className="flex items-center gap-1"><Eye size={11} />{Number(offer.views)}</span>
                      <span className="flex items-center gap-1"><MousePointer size={11} />{Number(offer.clicks)}</span>
                      <span className="flex items-center gap-1"><Bookmark size={11} />{Number(offer.saves)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-10 text-sm text-[var(--text-muted)]">No offers yet</div>
          )}
        </div>

        {/* Followers — narrower */}
        <div className="card p-0 overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
            <h3 className="font-heading font-semibold text-[var(--text)] text-sm">Followers</h3>
            <div className="flex items-center gap-3">
              {v.total_followers > 0 && !data.locked.subscriber_count && (
                <button onClick={() => setShowFollowers(true)} className="text-xs text-[var(--primary)] font-semibold hover:underline">View all</button>
              )}
              <Link to="/vendor/audience" className="text-xs text-[var(--primary)] font-semibold hover:underline">Insights</Link>
            </div>
          </div>
          <div className="relative px-5 py-4 border-b border-[var(--border)] flex items-center gap-4 overflow-hidden">
            <div>
              <div
                className="font-heading font-bold text-3xl text-[var(--text)]"
                style={data.locked.subscriber_count ? { filter: 'blur(6px)', userSelect: 'none' } : undefined}
              >
                {(followers?.total ?? v.total_followers).toLocaleString()}
              </div>
              <div className="text-xs text-[var(--text-muted)]">total</div>
            </div>
            {followers && !data.locked.subscriber_count && (
              <div className={`px-3 py-1.5 rounded-xl text-sm font-bold ${(followers.growth_pct ?? 0) >= 0 ? 'bg-[var(--accent-light)] text-emerald-700 dark:text-emerald-400' : 'bg-[var(--danger-light)] text-red-600 dark:text-red-400'}`}>
                {(followers.growth_pct ?? 0) >= 0 ? '+' : ''}{followers.growth_pct ?? 0}% this month
              </div>
            )}
            {data.locked.subscriber_count && (
              <Link
                to="/vendor/select-plan"
                className="absolute inset-0 flex items-center justify-center bg-white/40 dark:bg-black/40 hover:bg-white/55 dark:hover:bg-black/55 transition-colors"
              >
                <span className="text-[10px] font-bold bg-[var(--primary)] text-white px-2.5 py-1 rounded-full shadow-sm">Upgrade</span>
              </Link>
            )}
          </div>
          <div className="divide-y divide-[var(--border)]">
            {followers?.locked.subscriber_details ? (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-sm text-[var(--text-muted)]">
                <span>The follower list isn't included in your current plan</span>
                <Link to="/vendor/select-plan" className="text-xs font-bold text-[var(--primary)] px-3 py-1.5 rounded-full border border-[var(--primary)]/30 hover:bg-[var(--primary)]/10 transition-colors">Upgrade to unlock</Link>
              </div>
            ) : followers && followers.followers.length > 0 ? followers.followers.map((f) => (
              <div key={f.id} className="flex items-center gap-3 px-5 py-2.5">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary font-bold text-sm overflow-hidden">
                  {f.avatar_url ? <img src={f.avatar_url} alt="" className="w-full h-full object-cover" /> : f.name?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[var(--text)] truncate">{f.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{f.city || '—'}</p>
                </div>
                <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">{new Date(f.followed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
              </div>
            )) : (
              <div className="text-center py-8 text-sm text-[var(--text-muted)]">No followers yet</div>
            )}
          </div>
        </div>
      </div>

      </div>{/* end main content */}

      {showQr && <ShopQrModal vendorId={v.id} businessName={v.business_name} onClose={() => setShowQr(false)} />}
      {showFollowers && <FollowersModal vendorId={v.id} onClose={() => setShowFollowers(false)} />}
      {showReviews && <ReviewsModal onClose={() => setShowReviews(false)} />}
    </div>
  );

}


const QR_REGION_ID = 'redemption-qr-reader';

function VerifyRedemptionCard() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ offer_title: string; customer: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const verify = async (rawCode?: string) => {
    const clean = (rawCode ?? code).trim().toUpperCase();
    if (clean.length !== 6) { setError('Enter the 6-character code'); return; }
    setBusy(true); setError(null); setResult(null);
    try {
      const res = await api.post('/vendor/redemptions/verify', { code: clean });
      if (res.data.success) { setResult(res.data.data); setCode(''); }
      else setError(res.data.error ?? 'Invalid code');
    } catch (err: any) {
      setError(err.response?.data?.error ?? 'Verification failed');
    } finally { setBusy(false); }
  };

  const stopScan = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try { await scanner.stop(); scanner.clear(); } catch { /* already stopped */ }
    }
    setScanning(false);
  }, []);

  const startScan = async () => {
    setScanError(null);
    setScanning(true);
    // Mounts the target <div> before Html5Qrcode looks for it.
    await new Promise((r) => setTimeout(r, 0));
    try {
      const scanner = new Html5Qrcode(QR_REGION_ID);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          // The customer's QR encodes the raw redemption code directly
          // (see offer_detail_screen.dart's QrImageView) — same string a
          // vendor would otherwise type in by hand.
          const clean = decodedText.trim().toUpperCase();
          setCode(clean);
          stopScan();
          verify(clean);
        },
        () => { /* per-frame "no QR found yet" callback — expected, not an error */ },
      );
    } catch {
      setScanError('Could not access camera. Check browser permissions.');
      setScanning(false);
      scannerRef.current = null;
    }
  };

  useEffect(() => () => { stopScan(); }, [stopScan]);

  return (
    <div className="card p-4 mb-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 min-w-[180px]">
          <span className="text-lg">🎟️</span>
          <div>
            <p className="text-sm font-bold text-[var(--text)]">Verify Redemption</p>
            <p className="text-[10px] text-[var(--text-muted)]">Enter the customer's in-store code, or scan their QR</p>
          </div>
        </div>
        <input
          className="input flex-1 min-w-[140px] font-mono tracking-[0.3em] text-center uppercase"
          placeholder="AB12CD"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && verify()}
        />
        <button onClick={() => verify()} disabled={busy} className="btn btn-primary btn-sm">
          {busy ? 'Verifying…' : 'Verify'}
        </button>
        <button
          onClick={() => (scanning ? stopScan() : startScan())}
          className="btn btn-secondary btn-sm flex items-center gap-1.5"
          title="Scan customer's QR code"
        >
          <ScanLine size={14} /> {scanning ? 'Cancel Scan' : 'Scan QR'}
        </button>
      </div>
      {scanning && (
        <div className="mt-3">
          <div id={QR_REGION_ID} className="w-full max-w-[280px] mx-auto rounded-xl overflow-hidden border border-[var(--border)]" />
          <p className="text-xs text-[var(--text-muted)] text-center mt-2">Point the camera at the customer's redemption QR code</p>
        </div>
      )}
      {scanError && <p className="text-xs text-[var(--danger)] mt-2">{scanError}</p>}
      {error && <p className="text-xs text-[var(--danger)] mt-2">{error}</p>}
      {result && (
        <p className="text-xs font-semibold mt-2" style={{ color: 'var(--accent)' }}>
          ✅ Verified — {result.customer} redeemed "{result.offer_title}"
        </p>
      )}
    </div>
  );
}
