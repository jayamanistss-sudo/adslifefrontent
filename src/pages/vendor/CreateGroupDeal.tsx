import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import BackButton from '../../components/BackButton';
import { api, endpoints } from '../../utils/api';

interface OwnOffer { id: number; title: string; is_active: boolean }
interface BundleCandidate { id: number; title: string; business_name: string; vendor_id: number }

const MIN_MEMBER_OPTIONS = [2, 3, 5, 10, 20];
const DURATION_OPTIONS = [
  { hours: 6, label: '6h' }, { hours: 12, label: '12h' }, { hours: 24, label: '24h' },
  { hours: 48, label: '2d' }, { hours: 72, label: '3d' },
];

export default function CreateGroupDeal() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [ownOffers, setOwnOffers] = useState<OwnOffer[]>([]);
  const [ownVendorId, setOwnVendorId] = useState<number | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [minMembers, setMinMembers] = useState(3);
  const [durationHours, setDurationHours] = useState(24);

  const [bundleSearch, setBundleSearch] = useState('');
  const [candidates, setCandidates] = useState<BundleCandidate[]>([]);
  const [searchingCandidates, setSearchingCandidates] = useState(false);
  const [selectedBundle, setSelectedBundle] = useState<BundleCandidate[]>([]);
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Promise.all([
      api.get(endpoints.myOffers),
      api.get(endpoints.vendorProfile),
    ]).then(([offersRes, profileRes]) => {
      if (offersRes.data.success) {
        setOwnOffers((offersRes.data.data ?? []).filter((o: any) => o.is_active));
      }
      if (profileRes.data.success) {
        setOwnVendorId(profileRes.data.data?.id ?? null);
      }
    }).catch(() => toast.error('Could not load your offers')).finally(() => setLoading(false));
  }, []);

  const onSearchChange = (q: string) => {
    setBundleSearch(q);
    if (searchDebounce.current) clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => searchCandidates(q), 350);
  };

  const searchCandidates = async (q: string) => {
    if (!ownVendorId) return;
    setSearchingCandidates(true);
    try {
      const res = await api.get(endpoints.groupDealBundleCandidates(ownVendorId, q));
      if (res.data.success) setCandidates(res.data.data ?? []);
    } catch { /* silent — non-critical picker */ }
    finally { setSearchingCandidates(false); }
  };

  const handleSubmit = async () => {
    if (!selectedOfferId) { toast.error('Pick one of your offers first'); return; }
    setSubmitting(true);
    try {
      const res = await api.post(endpoints.groupDealCreate, {
        offer_id: selectedOfferId,
        min_members: minMembers,
        duration_hours: durationHours,
        ...(selectedBundle.length ? { bundle_offer_ids: selectedBundle.map((c) => c.id) } : {}),
      });
      if (res.data.success) {
        toast.success('Group deal created!');
        navigate('/group-deals');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error ?? 'Failed to create deal');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl pb-6">
        <BackButton to="/vendor/dashboard" />
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-16 rounded-xl" />)}</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl pb-6">
      <BackButton to="/vendor/dashboard" />
      <h1 className="text-2xl font-heading font-bold text-[var(--text)] mb-1 flex items-center gap-2">
        <PlusCircle size={22} className="text-primary" /> Create Group Deal
      </h1>
      <p className="text-sm text-[var(--text-muted)] mb-6">Unlock a discount once enough people join together.</p>

      <div className="card p-5 mb-4">
        <h3 className="font-heading font-semibold text-[var(--text)] mb-3">Your offer</h3>
        {ownOffers.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No active offers to bundle. Create an offer first.</p>
        ) : (
          <div className="space-y-2">
            {ownOffers.map((o) => (
              <label key={o.id} className="flex items-center gap-2.5 cursor-pointer">
                <input type="radio" name="anchor-offer" checked={selectedOfferId === o.id}
                  onChange={() => setSelectedOfferId(o.id)} className="accent-primary" />
                <span className="text-sm text-[var(--text)]">{o.title}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5 mb-4">
        <h3 className="font-heading font-semibold text-[var(--text)] mb-3">Minimum members to activate</h3>
        <div className="flex flex-wrap gap-2">
          {MIN_MEMBER_OPTIONS.map((n) => (
            <button key={n} type="button" onClick={() => setMinMembers(n)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                minMembers === n ? 'bg-primary text-white border-transparent' : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)]'
              }`}>{n}</button>
          ))}
        </div>
      </div>

      <div className="card p-5 mb-4">
        <h3 className="font-heading font-semibold text-[var(--text)] mb-3">Runs for</h3>
        <div className="flex flex-wrap gap-2">
          {DURATION_OPTIONS.map(({ hours, label }) => (
            <button key={hours} type="button" onClick={() => setDurationHours(hours)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                durationHours === hours ? 'bg-primary text-white border-transparent' : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)]'
              }`}>{label}</button>
          ))}
        </div>
      </div>

      <div className="card p-5 mb-6">
        <h3 className="font-heading font-semibold text-[var(--text)] mb-1">Bundle with nearby vendors (optional)</h3>
        <p className="text-xs text-[var(--text-muted)] mb-3">Only shows vendors who opted in to bundling. Max 3.</p>

        {selectedBundle.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {selectedBundle.map((c) => (
              <span key={c.id} className="text-xs font-medium pl-2.5 pr-1.5 py-1 rounded-full bg-primary/10 text-primary flex items-center gap-1">
                {c.title} · {c.business_name}
                <button type="button" onClick={() => setSelectedBundle((s) => s.filter((x) => x.id !== c.id))}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {selectedBundle.length < 3 && (
          <>
            <div className="relative mb-2">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input className="input pl-8" placeholder="Search offers or businesses…"
                value={bundleSearch} onChange={(e) => onSearchChange(e.target.value)} />
            </div>
            {searchingCandidates ? (
              <div className="skeleton h-10 rounded-lg" />
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {candidates.filter((c) => !selectedBundle.some((s) => s.id === c.id)).map((c) => (
                  <button key={c.id} type="button"
                    onClick={() => setSelectedBundle((s) => [...s, c])}
                    className="w-full text-left flex items-center justify-between p-2 rounded-lg hover:bg-[var(--surface-2)] transition-colors">
                    <div>
                      <p className="text-sm text-[var(--text)]">{c.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">{c.business_name}</p>
                    </div>
                    <PlusCircle size={16} className="text-primary" />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <button onClick={handleSubmit} disabled={submitting} className="btn btn-primary w-full">
        {submitting ? 'Creating…' : 'Create Group Deal'}
      </button>
    </div>
  );
}
