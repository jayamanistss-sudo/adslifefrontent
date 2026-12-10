import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone, MapPin, Gift, CheckCircle2, XCircle, LocateFixed } from 'lucide-react';
import { api, endpoints } from '../utils/api';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { useGeolocation } from '../hooks/useGeolocation';
import toast from 'react-hot-toast';

/* ─── Validation ─────────────────────────────────────── */
const validators = {
  name:     (v: string) => /^[A-Za-z\s]{2,}$/.test(v.trim()),
  email:    (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  phone:    (v: string) => /^\d{10}$/.test(v),
  city:     (v: string) => /^[A-Za-z\s]{2,}$/.test(v.trim()),
  password: (v: string) => /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{6,}$/.test(v),
};
const messages = {
  name:     'Only letters and spaces (min 2 chars)',
  email:    'Enter a valid email address',
  phone:    'Must be exactly 10 digits',
  city:     'Only letters and spaces',
  password: 'Min 6 chars · 1 uppercase · 1 number · 1 special',
};
type Field = 'name' | 'email' | 'phone' | 'city' | 'password';

/* ─── Left panel (shared with Login) ─────────────────── */
const AD_FLOATERS = [
  { emoji: '🏷️', label: '50% OFF',    sub: 'Flash Sale',    x: 8,  y: 15, delay: 0,   dur: 9  },
  { emoji: '🪙',  label: '+20 Coins',  sub: 'Reward earned', x: 68, y: 10, delay: 1.5, dur: 11 },
  { emoji: '📍',  label: 'Near You',   sub: 'Chennai deals', x: 75, y: 55, delay: 3,   dur: 8  },
  { emoji: '🔥',  label: 'Trending',   sub: '1.2k views',    x: 12, y: 85, delay: 2,   dur: 13 },
  { emoji: '🎯',  label: 'For You',    sub: 'Personalised',  x: 70, y: 80, delay: 0.5, dur: 10 },
  { emoji: '💸',  label: '₹200 off',   sub: 'Min ₹999',      x: 43, y: 90, delay: 4,   dur: 12 },
  { emoji: '⚡',  label: '2 hrs left', sub: 'Limited deal',  x: 58, y: 32, delay: 2.5, dur: 7  },
  { emoji: '🛍️', label: 'New Offer',  sub: 'Just added',    x: 38, y: 5,  delay: 1,   dur: 14 },
];

function LeftPanel() {
  return (
    <div className="hidden lg:flex auth-panel-left relative flex-col justify-between overflow-hidden h-full">
      {[{w:340,h:340,x:-8,y:-10,op:.18,d:0,dur:20},{w:260,h:260,x:55,y:60,op:.14,d:4,dur:16},{w:180,h:180,x:70,y:-5,op:.12,d:8,dur:22},{w:140,h:140,x:20,y:75,op:.10,d:2,dur:18}].map((o,i)=>(
        <div key={i} className="auth-orb absolute rounded-full" style={{width:o.w,height:o.h,left:`${o.x}%`,top:`${o.y}%`,background:'radial-gradient(circle,rgba(255,255,255,.22) 0%,rgba(255,255,255,0) 70%)',['--op' as string]:o.op,['--dur' as string]:`${o.dur}s`,['--delay' as string]:`${o.d}s`}}/>
      ))}

      {AD_FLOATERS.map((f,i)=>(
        <div key={i} className="auth-float absolute z-10" style={{left:`${f.x}%`,top:`${f.y}%`,['--dur' as string]:`${f.dur}s`,['--delay' as string]:`${f.delay}s`}}>
          <div className="auth-floater-card">
            <span className="text-lg leading-none">{f.emoji}</span>
            <div>
              <div className="text-white text-xs font-bold leading-tight">{f.label}</div>
              <div className="text-white/65 text-[10px] leading-snug">{f.sub}</div>
            </div>
          </div>
        </div>
      ))}

      <div className="relative z-20 flex flex-col justify-between h-full p-8 xl:p-10">
        <div className="flex items-center gap-3">
          <div className="brand-mark brand-mark-lg bg-white/20 backdrop-blur-sm border-white/30">A</div>
          <span className="text-white font-bold text-xl tracking-tight">AdsLife</span>
        </div>
        <div className="space-y-5 my-auto py-8">
          <span className="inline-block bg-white/15 border border-white/30 text-white text-[10px] font-bold px-3 py-1.5 rounded-full tracking-widest uppercase">
            Local Deals · Rewards · Discovery
          </span>
          <h2 className="text-white font-black text-4xl xl:text-5xl leading-[1.1]">Discover deals<br/>in your city.</h2>
          <p className="text-white/75 text-sm leading-relaxed max-w-xs">Join thousands earning coins while exploring the best local offers around them.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {['🎯 Personalised','🪙 Earn Coins','📍 Local First','🔥 Streaks'].map(f=>(
              <span key={f} className="bg-white/12 border border-white/22 text-white/90 text-xs px-3 py-1.5 rounded-full">{f}</span>
            ))}
          </div>
          <div className="flex gap-7 pt-2">
            {[['50K+','Users'],['200+','Cities'],['1M+','Coins Earned']].map(([n,l])=>(
              <div key={l}><p className="text-white font-black text-2xl">{n}</p><p className="text-white/60 text-xs mt-0.5">{l}</p></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Password strength ───────────────────────────────── */
function PasswordStrength({ value }: { value: string }) {
  if (!value) return null;
  const checks = [
    { label: 'Uppercase', ok: /[A-Z]/.test(value) },
    { label: 'Number',    ok: /[0-9]/.test(value) },
    { label: 'Special',   ok: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(value) },
    { label: '6+ chars',  ok: value.length >= 6 },
  ];
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {checks.map(({ label, ok }) => (
        <span key={label} className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border transition-all ${
          ok
            ? 'bg-[var(--accent-light)] border-[rgba(16,185,129,0.2)] text-[var(--accent)]'
            : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)]'
        }`}>
          {ok ? <CheckCircle2 size={9} /> : <XCircle size={9} />}
          {label}
        </span>
      ))}
    </div>
  );
}

/* ─── Input field ─────────────────────────────────────── */
function InputField({ id, label, icon: Icon, error, touched, children }: {
  id: string; label: string; icon: React.ElementType;
  error: boolean; touched: boolean; children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-[10px] font-bold text-[var(--text-secondary)] mb-1.5 tracking-widest uppercase">
        {label}
      </label>
      <div className="relative rounded-xl border transition-all duration-200"
        style={{
          background: 'var(--surface)',
          borderColor: touched ? (error ? 'var(--danger)' : 'var(--accent)') : 'var(--border)',
          boxShadow: touched ? (error ? '0 0 0 3px rgba(239,68,68,0.10)' : '0 0 0 3px rgba(16,185,129,0.10)') : undefined,
        }}
        onFocus={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            (e.currentTarget as HTMLElement).style.borderColor = touched
              ? (error ? 'var(--danger)' : 'var(--accent)')
              : 'var(--primary)';
            if (!touched) (e.currentTarget as HTMLElement).style.boxShadow = '0 0 0 3px var(--primary-muted)';
          }
        }}
      >
        <Icon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
        {children}
        {touched && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {error
              ? <XCircle size={13} style={{ color: 'var(--danger)' }} />
              : <CheckCircle2 size={13} style={{ color: 'var(--accent)' }} />
            }
          </span>
        )}
      </div>
      {touched && error && (
        <p className="mt-1 text-[11px] text-[var(--danger)] flex items-center gap-1">
          <XCircle size={10} /> {messages[id as Field]}
        </p>
      )}
    </div>
  );
}

/* ─── Main ────────────────────────────────────────────── */
export default function Register() {
  const navigate       = useNavigate();
  const [searchParams] = useSearchParams();
  const refCode        = searchParams.get('ref') ?? '';

  const [form, setForm]       = useState({ name: '', email: '', password: '', phone: '', city: '' });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [showPw, setShowPw]   = useState(false);
  const [loading, setLoading] = useState(false);
  const [detectingCity, setDetectingCity] = useState(false);
  const cityEditedByUser = useRef(false);

  const { lat, lng, loading: geoLoading, error: geoError } = useGeolocation();

  useEffect(() => {
    if (geoLoading || geoError || cityEditedByUser.current || form.city) return;
    setDetectingCity(true);
    api.get(endpoints.targetingResolve(String(lat), String(lng)))
      .then((r) => {
        const city = r.data?.data?.city;
        if (city && !cityEditedByUser.current) setForm((f) => ({ ...f, city }));
      })
      .catch(() => {})
      .finally(() => setDetectingCity(false));
  }, [geoLoading, geoError, lat, lng]);

  const field = (key: Field, value: string) => {
    if (key === 'city') cityEditedByUser.current = true;
    if (key === 'phone') value = value.replace(/\D/g, '').slice(0, 10);
    if (key === 'name' || key === 'city') value = value.replace(/[^A-Za-z\s]/g, '');
    setForm(f => ({ ...f, [key]: value }));
  };
  const blur    = (key: Field) => setTouched(t => ({ ...t, [key]: true }));
  const isErr   = (key: Field) => !!touched[key] && !validators[key](form[key]);
  const allValid = (['name', 'email', 'password', 'phone', 'city'] as Field[]).every(k => validators[k](form[k]));

  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, phone: true, city: true });
    if (!allValid) return;
    setLoading(true);
    try {
      const res = await api.post(endpoints.register, { ...form, ...(refCode ? { ref: refCode } : {}) });
      if (res.data.success) {
        toast.success(refCode
          ? 'Account created! Sign in to claim your 20 bonus coins 🎉'
          : 'Account created! Please sign in.');
        navigate('/login');
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      toast.error(e.response?.data?.error ?? 'Registration failed');
    } finally { setLoading(false); }
  };

  const inp = 'w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] outline-none pl-9 pr-8 py-2.5';

  return (
    <div className="h-screen w-screen overflow-hidden grid lg:grid-cols-[0.82fr_1.18fr]">
      <LeftPanel />

      <div className="auth-form-panel relative flex flex-col justify-center overflow-hidden h-full px-6 py-5 sm:px-8 xl:px-14">
        <div className="auth-accent-bar" />

        <div className="auth-enter relative z-10 w-full max-w-[420px] mx-auto">
          <div className="auth-stagger-1 flex items-center gap-2.5 mb-4">
            <div className="brand-mark brand-mark-md">A</div>
            <span className="font-bold text-[var(--text)] text-[15px] tracking-tight">AdsLife</span>
          </div>

          {/* Heading */}
          <div className="auth-stagger-1 mb-4">
            <p className="text-[11px] font-semibold text-[var(--primary)] uppercase tracking-widest mb-0.5">Start for free</p>
            <h1 className="font-heading font-black text-[26px] text-[var(--text)] leading-tight">Create account</h1>
            <p className="text-[var(--text-muted)] text-sm mt-0.5">Join AdsLife and start discovering local deals</p>
          </div>

          {/* Referral bonus */}
          {refCode && (
            <div className="auth-stagger-2 flex items-start gap-2.5 bg-[var(--warning-light)] border border-[rgba(245,158,11,0.2)] rounded-xl px-3 py-2.5 mb-3">
              <Gift size={13} style={{ color: 'var(--warning)' }} className="flex-shrink-0 mt-0.5" />
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Invited with <strong>{refCode}</strong> — get <strong>20 bonus coins</strong> on signup!
              </p>
            </div>
          )}

          {/* Google */}
          <div className="auth-stagger-2">
            <GoogleAuthButton label="Sign up with Google" refCode={refCode} />
          </div>

          {/* Divider */}
          <div className="auth-stagger-3 flex items-center gap-3 my-3.5">
            <div className="flex-1 h-px bg-[var(--border)]" />
            <span className="text-[10px] text-[var(--text-muted)] font-semibold tracking-widest uppercase">or</span>
            <div className="flex-1 h-px bg-[var(--border)]" />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3">

            <div className="auth-stagger-3">
              <InputField id="name" label="Full name" icon={User} error={isErr('name')} touched={!!touched.name}>
                <input id="reg-name" type="text" required autoComplete="name" className={inp}
                  placeholder="Enter your full name"
                  value={form.name} onChange={e => field('name', e.target.value)} onBlur={() => blur('name')} />
              </InputField>
            </div>

            <div className="auth-stagger-4">
              <InputField id="email" label="Email" icon={Mail} error={isErr('email')} touched={!!touched.email}>
                <input id="reg-email" type="email" required autoComplete="email" className={inp}
                  placeholder="you@example.com"
                  value={form.email} onChange={e => field('email', e.target.value)} onBlur={() => blur('email')} />
              </InputField>
            </div>

            <div className="auth-stagger-5 grid grid-cols-2 gap-3">
              <InputField id="phone" label="Phone" icon={Phone} error={isErr('phone')} touched={!!touched.phone}>
                <input id="reg-phone" type="tel" inputMode="numeric" maxLength={10} required className={inp}
                  placeholder="9876543210"
                  value={form.phone} onChange={e => field('phone', e.target.value)} onBlur={() => blur('phone')} />
              </InputField>
              <InputField id="city" label="City" icon={MapPin} error={isErr('city')} touched={!!touched.city}>
                <input id="reg-city" type="text" required autoComplete="address-level2" className={inp}
                  style={{ paddingRight: 28 }}
                  placeholder={detectingCity ? 'Detecting…' : 'Your city'}
                  value={form.city} onChange={e => field('city', e.target.value)} onBlur={() => blur('city')} />
                {detectingCity && (
                  <LocateFixed size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] animate-pulse" />
                )}
              </InputField>
            </div>

            <div className="auth-stagger-6">
              <InputField id="password" label="Password" icon={Lock} error={isErr('password')} touched={!!touched.password}>
                <input id="reg-password" type={showPw ? 'text' : 'password'} required autoComplete="new-password"
                  className={inp} style={{ paddingRight: 58 }} placeholder="Create a password"
                  value={form.password} onChange={e => field('password', e.target.value)} onBlur={() => blur('password')} />
                <button type="button" onClick={() => setShowPw(!showPw)} tabIndex={-1}
                  className="absolute right-8 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
                  {showPw ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </InputField>
              <PasswordStrength value={form.password} />
            </div>

            <div className="auth-stagger-6">
              <button type="submit" disabled={loading}
                className="btn btn-primary btn-lg btn-shine w-full mt-1"
                style={{ opacity: (!allValid && Object.keys(touched).length > 0) ? 0.75 : 1 }}>
                {loading
                  ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating account…</>
                  : <>Create Account <span className="text-white/70 text-base ml-1">→</span></>
                }
              </button>
            </div>
          </form>

          <p className="auth-stagger-6 text-center text-sm text-[var(--text-muted)] mt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-[var(--primary)] font-semibold hover:underline underline-offset-2">Sign in</Link>
          </p>
          <p className="text-center text-[10px] text-[var(--text-muted)] mt-1.5">
            By signing up you agree to our{' '}
            <a href="/terms" className="underline underline-offset-2 hover:text-[var(--text)] transition-colors">Terms</a>{' & '}
            <a href="/privacy" className="underline underline-offset-2 hover:text-[var(--text)] transition-colors">Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  );
}
