import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Globe, ExternalLink, Check, X, Play, Plus, Pencil, EyeOff, Eye, Search, Store, ShieldCheck, Loader2,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import { Modal } from '../../components/ui/Modal';
import { api, endpoints } from '../../utils/api';

// ── Types (raw API rows) ────────────────────────────────────────────────────

interface Candidate {
  id: number; vendor_id: number; title: string; description: string | null;
  discount_percent: string | null; original_price: string | null; offer_price: string | null;
  coupon_code: string | null; valid_until: string | null; source_url: string; excerpt: string | null;
  extracted_by: string; status: 'pending' | 'approved' | 'rejected'; offer_id: number | null;
  created_at: string; business_name: string; vendor_category: string; vendor_claimed: boolean;
}

interface Listing {
  id: number; business_name: string; category: string; city: string | null; address: string | null;
  website: string | null; phone: string | null; lat: string | null; lng: string | null; status: string;
  is_claimed: boolean; discovery_enabled: boolean; discovery_last_run_at: string | null;
  discovery_last_status: string | null; pending_candidates: number; live_web_offers: number; pending_claims: number;
}

interface Claim {
  id: number; vendor_id: number; user_id: number; contact_name: string; phone: string; role: string;
  message: string | null; status: string; review_note: string | null; created_at: string;
  business_name: string; vendor_address: string | null; vendor_phone: string | null; vendor_website: string | null;
  user_name: string; user_email: string; user_phone: string | null;
}

interface CandidateDraft {
  title: string; description: string; discount_percent: string; original_price: string;
  offer_price: string; coupon_code: string; valid_until: string;
}

interface ListingForm {
  business_name: string; category: string; address: string; phone: string; website: string;
  lat: string; lng: string; description: string;
}

type Tab = 'queue' | 'listings' | 'claims';
type ReviewStatus = 'pending' | 'approved' | 'rejected';

const EMPTY_LISTING: ListingForm = {
  business_name: '', category: '', address: '', phone: '', website: '', lat: '', lng: '', description: '',
};

// ── Helpers ─────────────────────────────────────────────────────────────────

const errMsg = (err: unknown, fallback: string): string => {
  const data = (err as { response?: { data?: { error?: string; message?: string | string[] } } })?.response?.data;
  const m = data?.error ?? data?.message;
  return Array.isArray(m) ? m[0] : m || fallback;
};

/** Timestamp → YYYY-MM-DD in IST, for <input type="date">. */
const toDateInput = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';

const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v));

const hostOf = (url: string | null) => {
  if (!url) return '';
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
};

const ago = (iso: string | null) => {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} h ago`;
  return `${Math.round(hrs / 24)} days ago`;
};

const draftFrom = (c: Candidate): CandidateDraft => ({
  title: c.title,
  description: c.description ?? '',
  discount_percent: c.discount_percent != null ? String(Number(c.discount_percent)) : '',
  original_price: c.original_price != null ? String(Number(c.original_price)) : '',
  offer_price: c.offer_price != null ? String(Number(c.offer_price)) : '',
  coupon_code: c.coupon_code ?? '',
  valid_until: toDateInput(c.valid_until),
});

// ── Page ────────────────────────────────────────────────────────────────────

export default function AdminDiscovery() {
  const [tab, setTab] = useState<Tab>('queue');
  const [pendingCount, setPendingCount] = useState(0);
  const [claimCount, setClaimCount] = useState(0);
  const [listingCount, setListingCount] = useState(0);

  return (
    <div className="pb-6">
      <BackButton to="/admin/dashboard" />
      <div className="page-header">
        <div>
          <h1 className="page-title">Offer discovery</h1>
          <p className="page-subtitle">
            Shops we listed ourselves, offers found on their websites each morning, and owners claiming their shop.
          </p>
        </div>
      </div>

      <div className="flex gap-2 mb-5 flex-wrap">
        {([
          ['queue', 'Found offers', pendingCount],
          ['listings', 'Shop listings', listingCount],
          ['claims', 'Claims', claimCount],
        ] as const).map(([v, l, c]) => (
          <button key={v} onClick={() => setTab(v)} className={`filter-tab ${tab === v ? 'active' : ''}`}>
            {l} {c > 0 && <span className="ml-1 opacity-75">({c})</span>}
          </button>
        ))}
      </div>

      {tab === 'queue' && <ReviewQueue onPendingCount={setPendingCount} />}
      {tab === 'listings' && <Listings onCount={setListingCount} />}
      {tab === 'claims' && <Claims onPendingCount={setClaimCount} />}

      {/* Counts for the tabs not currently open. */}
      <TabCounts
        skip={tab}
        onPending={setPendingCount}
        onListings={setListingCount}
        onClaims={setClaimCount}
      />
    </div>
  );
}

function TabCounts({ skip, onPending, onListings, onClaims }: {
  skip: Tab; onPending: (n: number) => void; onListings: (n: number) => void; onClaims: (n: number) => void;
}) {
  useEffect(() => {
    if (skip !== 'queue') {
      api.get('/admin/discovery/candidates?status=pending&page=1')
        .then((r) => onPending(r.data?.data?.total ?? 0)).catch(() => {});
    }
    if (skip !== 'listings') {
      api.get('/admin/discovery/listings')
        .then((r) => onListings((r.data?.data ?? []).length)).catch(() => {});
    }
    if (skip !== 'claims') {
      api.get('/admin/discovery/claims?status=pending')
        .then((r) => onClaims((r.data?.data ?? []).length)).catch(() => {});
    }
  }, [skip]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// ── Found offers (review queue) ─────────────────────────────────────────────

function ReviewQueue({ onPendingCount }: { onPendingCount: (n: number) => void }) {
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const [rows, setRows] = useState<Candidate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<number, CandidateDraft>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const load = (p: number) => {
    setLoading(true);
    api.get(`/admin/discovery/candidates?status=${status}&page=${p}`)
      .then((r) => {
        const d = r.data?.data;
        if (!d) return;
        setRows((prev) => (p === 1 ? d.rows : [...prev, ...d.rows]));
        setTotal(d.total);
        setPage(p);
        if (status === 'pending') onPendingCount(d.total);
        setDrafts((prev) => {
          const next = p === 1 ? {} : { ...prev };
          for (const c of d.rows as Candidate[]) next[c.id] = draftFrom(c);
          return next;
        });
      })
      .catch((err) => toast.error(errMsg(err, 'Could not load found offers')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(1); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (id: number, k: keyof CandidateDraft, v: string) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [k]: v } }));

  const removeRow = (id: number) => {
    setRows((r) => r.filter((c) => c.id !== id));
    setTotal((t) => t - 1);
    if (status === 'pending') onPendingCount(Math.max(0, total - 1));
  };

  const approve = async (c: Candidate) => {
    const d = drafts[c.id];
    if (d.title.trim().length < 4) { toast.error('Title is too short'); return; }
    setBusy(c.id);
    try {
      const r = await api.post(`/admin/discovery/candidates/${c.id}/approve`, {
        title: d.title.trim(),
        description: d.description.trim() || null,
        discount_percent: numOrNull(d.discount_percent),
        original_price: numOrNull(d.original_price),
        offer_price: numOrNull(d.offer_price),
        coupon_code: d.coupon_code.trim() || null,
        valid_until: d.valid_until || null,
      });
      toast.success(`Published as offer #${r.data?.data?.offer_id}`);
      removeRow(c.id);
    } catch (err) {
      toast.error(errMsg(err, 'Could not publish'));
    } finally {
      setBusy(null);
    }
  };

  const reject = async (c: Candidate) => {
    setBusy(c.id);
    try {
      await api.post(`/admin/discovery/candidates/${c.id}/reject`);
      toast.success('Rejected. It won\'t be suggested again.');
      removeRow(c.id);
    } catch (err) {
      toast.error(errMsg(err, 'Could not reject'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`btn btn-sm ${status === s ? 'btn-primary' : 'btn-secondary'} capitalize`}>
            {s}
          </button>
        ))}
        <span className="text-xs text-[var(--text-muted)] ml-auto">
          The crawler checks shop websites daily at 6:30 AM. Published offers expire 7 days after they were last seen.
        </span>
      </div>

      {loading && rows.length === 0 ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-40 rounded-xl" />)}</div>
      ) : rows.length === 0 ? (
        <div className="card p-10 text-center">
          <Globe size={36} className="mx-auto text-[var(--text-muted)] mb-3" />
          <p className="font-heading font-semibold text-[var(--text-secondary)]">
            {status === 'pending' ? 'Nothing to review' : `No ${status} offers`}
          </p>
          {status === 'pending' && (
            <p className="text-xs text-[var(--text-muted)] mt-1">New finds show up here after the next crawl.</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((c) => {
            const d = drafts[c.id] ?? draftFrom(c);
            const editable = c.status === 'pending';
            return (
              <div key={c.id} className="card p-4">
                <div className="flex items-start gap-3 flex-wrap mb-3">
                  <div className="flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link to={`/shop/${c.vendor_id}`} target="_blank" className="font-heading font-semibold text-[var(--text)] hover:underline">
                        {c.business_name}
                      </Link>
                      <span className="badge badge-neutral">{c.extracted_by === 'gemini' ? 'AI' : 'Keyword match'}</span>
                      {c.vendor_claimed && <span className="badge badge-accent">Owner on AdsLife</span>}
                    </div>
                    <a href={c.source_url} target="_blank" rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1 text-xs text-[var(--primary)] mt-1 hover:underline break-all">
                      <ExternalLink size={12} /> {c.source_url}
                    </a>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">Found {ago(c.created_at)}</span>
                </div>

                {c.excerpt && (
                  <blockquote className="text-xs text-[var(--text-secondary)] bg-[var(--surface-2)] border-l-2 border-[var(--border-strong)] rounded px-3 py-2 mb-3 whitespace-pre-line">
                    {c.excerpt}
                  </blockquote>
                )}

                {editable ? (
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                    <label className="sm:col-span-6">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Title</span>
                      <input className="input mt-1 w-full" value={d.title} maxLength={300}
                        onChange={(e) => setField(c.id, 'title', e.target.value)} />
                    </label>
                    <label className="sm:col-span-6">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Description</span>
                      <textarea className="input mt-1 w-full" rows={2} value={d.description} maxLength={2000}
                        onChange={(e) => setField(c.id, 'description', e.target.value)} />
                    </label>
                    <label className="sm:col-span-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Discount %</span>
                      <input className="input mt-1 w-full" type="number" min={0} max={95} value={d.discount_percent}
                        onChange={(e) => setField(c.id, 'discount_percent', e.target.value)} />
                    </label>
                    <label className="sm:col-span-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Original ₹</span>
                      <input className="input mt-1 w-full" type="number" min={0} value={d.original_price}
                        onChange={(e) => setField(c.id, 'original_price', e.target.value)} />
                    </label>
                    <label className="sm:col-span-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Offer ₹</span>
                      <input className="input mt-1 w-full" type="number" min={0} value={d.offer_price}
                        onChange={(e) => setField(c.id, 'offer_price', e.target.value)} />
                    </label>
                    <label className="sm:col-span-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Coupon</span>
                      <input className="input mt-1 w-full" value={d.coupon_code} maxLength={100}
                        onChange={(e) => setField(c.id, 'coupon_code', e.target.value)} />
                    </label>
                    <label className="sm:col-span-2">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Ends on (blank = 7 days)</span>
                      <input className="input mt-1 w-full" type="date" value={d.valid_until}
                        onChange={(e) => setField(c.id, 'valid_until', e.target.value)} />
                    </label>
                    <div className="sm:col-span-6 flex justify-end gap-2 pt-1">
                      <button className="btn btn-secondary btn-sm" disabled={busy === c.id} onClick={() => reject(c)}>
                        <X size={14} /> Reject
                      </button>
                      <button className="btn btn-primary btn-sm" disabled={busy === c.id} onClick={() => approve(c)}>
                        {busy === c.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Publish
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 flex-wrap text-sm">
                    <span className="font-medium text-[var(--text)]">{c.title}</span>
                    {c.offer_id && (
                      <Link to={`/offer/${c.offer_id}`} target="_blank" className="text-xs text-[var(--primary)] hover:underline">
                        View offer #{c.offer_id}
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {rows.length < total && (
            <div className="text-center pt-2">
              <button className="btn btn-secondary btn-sm" disabled={loading} onClick={() => load(page + 1)}>
                {loading ? 'Loading…' : `Load more (${total - rows.length} left)`}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ── Shop listings ───────────────────────────────────────────────────────────

function Listings({ onCount }: { onCount: (n: number) => void }) {
  const [rows, setRows] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [running, setRunning] = useState<number | null>(null);
  const [editing, setEditing] = useState<Listing | 'new' | null>(null);
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);

  const load = () => {
    setLoading(true);
    api.get('/admin/discovery/listings')
      .then((r) => { const d = r.data?.data ?? []; setRows(d); onCount(d.length); })
      .catch((err) => toast.error(errMsg(err, 'Could not load listings')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    api.get(endpoints.categoriesList(true))
      .then((r) => setCategories(((r.data?.data ?? []) as { slug: string; name: string }[]).map((c) => ({ slug: c.slug, name: c.name }))))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) =>
      r.business_name.toLowerCase().includes(s) || (r.category ?? '').includes(s) || (r.website ?? '').includes(s));
  }, [rows, q]);

  const patch = async (row: Listing, body: Record<string, unknown>, okMsg: string) => {
    try {
      await api.put(`/admin/discovery/listings/${row.id}`, body);
      toast.success(okMsg);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Could not save'));
    }
  };

  const runNow = async (row: Listing) => {
    setRunning(row.id);
    const t = toast.loading(`Checking ${hostOf(row.website)}… this takes up to a minute`);
    try {
      const r = await api.post(`/admin/discovery/listings/${row.id}/run`, {}, { timeout: 180000 });
      const d = r.data?.data;
      toast.success(
        d?.newCandidates
          ? `${d.newCandidates} new offer${d.newCandidates === 1 ? '' : 's'} to review`
          : d?.refreshed ? `${d.refreshed} live offer${d.refreshed === 1 ? '' : 's'} still on the site` : `Nothing new (${d?.status ?? 'done'})`,
        { id: t },
      );
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Crawl failed'), { id: t });
    } finally {
      setRunning(null);
    }
  };

  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

  return (
    <>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input className="input w-full pl-9" placeholder="Search shops" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn btn-primary btn-sm ml-auto" onClick={() => setEditing('new')}>
          <Plus size={15} /> Add shop
        </button>
      </div>

      {loading && rows.length === 0 ? (
        <div className="skeleton h-64 rounded-xl" />
      ) : shown.length === 0 ? (
        <div className="card p-10 text-center">
          <Store size={36} className="mx-auto text-[var(--text-muted)] mb-3" />
          <p className="font-heading font-semibold text-[var(--text-secondary)]">{q ? 'No matching shops' : 'No listings yet'}</p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--text-muted)] border-b border-[var(--border)]">
                <th className="px-4 py-2.5 font-medium">Shop</th>
                <th className="px-4 py-2.5 font-medium">Website</th>
                <th className="px-4 py-2.5 font-medium">Daily check</th>
                <th className="px-4 py-2.5 font-medium">Last run</th>
                <th className="px-4 py-2.5 font-medium text-right">Offers</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const hidden = r.status !== 'approved';
                return (
                  <tr key={r.id} className={`border-b border-[var(--border)] last:border-0 ${hidden ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3 align-top">
                      <Link to={`/shop/${r.id}`} target="_blank" className="font-medium text-[var(--text)] hover:underline">
                        {r.business_name}
                      </Link>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="badge badge-neutral">{catName(r.category)}</span>
                        {r.is_claimed
                          ? <span className="badge badge-accent">Owner on AdsLife</span>
                          : <span className="badge badge-neutral">Unclaimed</span>}
                        {hidden && <span className="badge badge-warning">Hidden</span>}
                        {r.pending_claims > 0 && <span className="badge badge-warning">{r.pending_claims} claim</span>}
                        {!r.lat && <span className="badge badge-neutral" title="No map pin, so it won't show in Nearby">No pin</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      {r.website ? (
                        <a href={r.website} target="_blank" rel="noopener noreferrer nofollow"
                          className="text-xs text-[var(--primary)] hover:underline">{hostOf(r.website)}</a>
                      ) : <span className="text-xs text-[var(--text-muted)]">none</span>}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input type="checkbox" checked={r.discovery_enabled} disabled={!r.website}
                          onChange={(e) => patch(r, { discovery_enabled: e.target.checked },
                            e.target.checked ? 'Daily check on' : 'Daily check off')} />
                        {r.discovery_enabled ? 'On' : 'Off'}
                      </label>
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="text-[var(--text-secondary)]">{ago(r.discovery_last_run_at)}</div>
                      {r.discovery_last_status && (
                        <div className="text-[var(--text-muted)] max-w-[220px] truncate" title={r.discovery_last_status}>
                          {r.discovery_last_status}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right text-xs whitespace-nowrap">
                      <div className="text-[var(--text)]">{r.live_web_offers} live</div>
                      {r.pending_candidates > 0 && <div className="text-[var(--warning)]">{r.pending_candidates} to review</div>}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center justify-end gap-1">
                        <button className="btn btn-ghost btn-icon-sm" title="Check website now"
                          disabled={!r.website || running !== null} onClick={() => runNow(r)}>
                          {running === r.id ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                        </button>
                        <button className="btn btn-ghost btn-icon-sm" title="Edit" onClick={() => setEditing(r)}>
                          <Pencil size={15} />
                        </button>
                        {!r.is_claimed && (
                          <button className="btn btn-ghost btn-icon-sm" title={hidden ? 'Show in app' : 'Hide from app'}
                            onClick={() => patch(r, { hidden: !hidden }, hidden ? 'Shown in app' : 'Hidden from app')}>
                            {hidden ? <Eye size={15} /> : <EyeOff size={15} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ListingModal
          listing={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </>
  );
}

function ListingModal({ listing, categories, onClose, onSaved }: {
  listing: Listing | null;
  categories: { slug: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ListingForm>(() => listing ? {
    business_name: listing.business_name, category: listing.category, address: listing.address ?? '',
    phone: listing.phone ?? '', website: listing.website ?? '', lat: listing.lat ?? '', lng: listing.lng ?? '',
    description: '',
  } : EMPTY_LISTING);
  const [saving, setSaving] = useState(false);
  // A claimed shop's details belong to its owner; admins only set the website here.
  const ownerManaged = !!listing?.is_claimed;
  const set = (k: keyof ListingForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!ownerManaged && form.business_name.trim().length < 2) { toast.error('Enter the shop name'); return; }
    const lat = numOrNull(form.lat);
    const lng = numOrNull(form.lng);
    if ((lat === null) !== (lng === null)) { toast.error('Enter both latitude and longitude, or neither'); return; }
    const body: Record<string, unknown> = { website: form.website.trim() || null };
    if (!ownerManaged) {
      Object.assign(body, {
        business_name: form.business_name.trim(),
        category: form.category || 'general',
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        lat, lng,
      });
      if (form.description.trim()) body.description = form.description.trim();
    }
    setSaving(true);
    try {
      if (listing) {
        await api.put(`/admin/discovery/listings/${listing.id}`, body);
        toast.success('Saved');
      } else {
        const r = await api.post('/admin/discovery/listings', body);
        toast.success(`Added as shop #${r.data?.data?.id}`);
      }
      onSaved();
    } catch (err) {
      toast.error(errMsg(err, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={() => !saving && onClose()}
      title={listing ? `Edit ${listing.business_name}` : 'Add a shop'}
      maxWidth="max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn btn-secondary btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      }
    >
      {ownerManaged && (
        <p className="text-xs text-[var(--text-muted)] mb-3">
          The owner manages this shop's details. You can only change the website used for the daily check.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {!ownerManaged && (
          <>
            <label className="col-span-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Shop name</span>
              <input className="input mt-1 w-full" value={form.business_name} maxLength={200}
                onChange={(e) => set('business_name', e.target.value)} />
            </label>
            <label className="col-span-2 sm:col-span-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Category</span>
              <select className="input mt-1 w-full" value={form.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">Choose…</option>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <label className="col-span-2 sm:col-span-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Phone</span>
              <input className="input mt-1 w-full" value={form.phone} maxLength={20} onChange={(e) => set('phone', e.target.value)} />
            </label>
            <label className="col-span-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Address</span>
              <input className="input mt-1 w-full" value={form.address} maxLength={500} onChange={(e) => set('address', e.target.value)} />
            </label>
          </>
        )}
        <label className="col-span-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Website</span>
          <input className="input mt-1 w-full" placeholder="https://…" value={form.website} maxLength={255}
            onChange={(e) => set('website', e.target.value)} />
        </label>
        {!ownerManaged && (
          <>
            <label>
              <span className="text-xs font-medium text-[var(--text-secondary)]">Latitude</span>
              <input className="input mt-1 w-full" type="number" step="any" value={form.lat} onChange={(e) => set('lat', e.target.value)} />
            </label>
            <label>
              <span className="text-xs font-medium text-[var(--text-secondary)]">Longitude</span>
              <input className="input mt-1 w-full" type="number" step="any" value={form.lng} onChange={(e) => set('lng', e.target.value)} />
            </label>
            <label className="col-span-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Description {listing && '(leave blank to keep the current one)'}
              </span>
              <textarea className="input mt-1 w-full" rows={2} maxLength={2000} value={form.description}
                onChange={(e) => set('description', e.target.value)} />
            </label>
          </>
        )}
      </div>
    </Modal>
  );
}

// ── Claims ──────────────────────────────────────────────────────────────────

function Claims({ onPendingCount }: { onPendingCount: (n: number) => void }) {
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const [rows, setRows] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    api.get(`/admin/discovery/claims?status=${status}`)
      .then((r) => {
        const d = r.data?.data ?? [];
        setRows(d);
        if (status === 'pending') onPendingCount(d.length);
      })
      .catch((err) => toast.error(errMsg(err, 'Could not load claims')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const review = async (c: Claim, action: 'approve' | 'reject') => {
    const msg = action === 'approve'
      ? `Hand ${c.business_name} over to ${c.contact_name}? They become its owner, offers we found online are taken down, and they get a 14-day Pro trial.`
      : `Reject ${c.contact_name}'s claim on ${c.business_name}? They'll be notified.`;
    if (!window.confirm(msg)) return;
    setBusy(c.id);
    try {
      await api.post(`/admin/discovery/claims/${c.id}/${action}`, { note: notes[c.id]?.trim() || undefined });
      toast.success(action === 'approve' ? 'Claim approved. The owner has been notified.' : 'Claim rejected');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Action failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`btn btn-sm ${status === s ? 'btn-primary' : 'btn-secondary'} capitalize`}>
            {s}
          </button>
        ))}
        {status === 'pending' && (
          <span className="text-xs text-[var(--text-muted)] ml-auto">
            Call the shop's own number (not the one on the claim) to confirm before approving.
          </span>
        )}
      </div>

      {loading && rows.length === 0 ? (
        <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="skeleton h-32 rounded-xl" />)}</div>
      ) : rows.length === 0 ? (
        <div className="card p-10 text-center">
          <ShieldCheck size={36} className="mx-auto text-[var(--text-muted)] mb-3" />
          <p className="font-heading font-semibold text-[var(--text-secondary)]">No {status} claims</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((c) => (
            <div key={c.id} className="card p-4">
              <div className="flex items-start gap-3 flex-wrap">
                <div className="flex-1 min-w-[220px]">
                  <Link to={`/shop/${c.vendor_id}`} target="_blank" className="font-heading font-semibold text-[var(--text)] hover:underline">
                    {c.business_name}
                  </Link>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {c.vendor_address || 'No address'}
                    {c.vendor_phone && <> · Shop phone <span className="text-[var(--text-secondary)]">{c.vendor_phone}</span></>}
                    {c.vendor_website && <> · {hostOf(c.vendor_website)}</>}
                  </p>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{ago(c.created_at)}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm mt-3">
                <div><span className="text-[var(--text-muted)]">Claimed by </span>{c.contact_name} <span className="capitalize text-[var(--text-muted)]">({c.role})</span></div>
                <div><span className="text-[var(--text-muted)]">Phone </span>{c.phone}</div>
                <div><span className="text-[var(--text-muted)]">Account </span>{c.user_name} · {c.user_email}</div>
                {c.user_phone && <div><span className="text-[var(--text-muted)]">Account phone </span>{c.user_phone}</div>}
              </div>
              {c.message && (
                <p className="text-sm text-[var(--text-secondary)] bg-[var(--surface-2)] rounded px-3 py-2 mt-3">{c.message}</p>
              )}
              {c.review_note && status !== 'pending' && (
                <p className="text-xs text-[var(--text-muted)] mt-2">Note: {c.review_note}</p>
              )}

              {status === 'pending' && (
                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  <input className="input flex-1 min-w-[200px]" placeholder="Note (shown to the claimant if rejected)"
                    maxLength={500} value={notes[c.id] ?? ''}
                    onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))} />
                  <button className="btn btn-secondary btn-sm" disabled={busy === c.id} onClick={() => review(c, 'reject')}>
                    <X size={14} /> Reject
                  </button>
                  <button className="btn btn-primary btn-sm" disabled={busy === c.id} onClick={() => review(c, 'approve')}>
                    <Check size={14} /> Approve
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
