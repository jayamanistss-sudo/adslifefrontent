import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Store, ShieldAlert, LifeBuoy, Image, Users, TrendingUp,
  Tag, Bell, ArrowUpRight, ArrowDownRight, Minus,
  Activity, DollarSign, Star, ChevronRight,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { api, endpoints } from '../../utils/api';
import toast from 'react-hot-toast';

interface Stats {
  totals: { users: number; vendors: number; offers: number; interactions: number; revenue: number };
  pending: { vendors: number; tickets: number; banners: number; spotlights: number; fraud: number };
  users: { this_month: number; growth_pct: number; today_active: number; role_breakdown: Record<string, number> };
  daily_signups: Array<{ d: string; cnt: number }>;
  recent_users: Array<{ id: number; name: string; email: string; role: string }>;
  recent_vendors: Array<{ id: number; business_name: string; status: string; subscription_plan: string; email: string }>;
}

const MotionLink = motion(Link);

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
    }
  }
};

const cardVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, ease: 'easeOut' } },
};

function TrendChip({ v }: { v: number }) {
  if (v > 0) return <span className="badge badge-accent"><ArrowUpRight size={12} />+{v}%</span>;
  if (v < 0) return <span className="badge badge-danger"><ArrowDownRight size={12} />{v}%</span>;
  return <span className="badge badge-neutral"><Minus size={12} />0%</span>;
}

export default function AdminDashboard() {
  const [stats, setStats]         = useState<Stats | null>(null);
  const [loading, setLoading]     = useState(true);
  const [broadcast, setBroadcast] = useState({ title: '', message: '', target: 'all' });
  const [sending, setSending]     = useState(false);

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      try {
        const r = await api.get(endpoints.adminStats);
        if (!cancelled && r.data.success) setStats(r.data.data);
      } catch { /* leave stats as-is */ }
      finally { if (!cancelled) setLoading(false); }
    };

    refresh();
    // Poll every 30s for near-live figures (new signups, approvals, payments).
    const pollFallback = setInterval(refresh, 30000);
    return () => { cancelled = true; clearInterval(pollFallback); };
  }, []);

  const handleBroadcast = async () => {
    if (!broadcast.title || !broadcast.message) { toast.error('Title and message required'); return; }
    setSending(true);
    try {
      const res = await api.post(endpoints.adminBroadcast, { title: broadcast.title, body: broadcast.message });
      toast.success(res.data.message);
      setBroadcast({ title: '', message: '', target: 'all' });
    } catch { toast.error('Failed to send broadcast'); }
    finally   { setSending(false); }
  };

  const signupData = (stats?.daily_signups ?? []).map((d) => ({ day: d.d.slice(5), users: Number(d.cnt) }));

  const pendingAlerts = stats ? [
    { label: 'Vendor requests', count: stats.pending.vendors,    to: '/admin/vendor-requests', tone: 'tone-amber',  icon: Store },
    { label: 'Support tickets', count: stats.pending.tickets,    to: '/admin/support-tickets', tone: 'tone-blue',   icon: LifeBuoy },
    { label: 'Banner ads',      count: stats.pending.banners,    to: '/admin/banner-ads',      tone: 'tone-purple', icon: Image },
    { label: 'Spotlights',      count: stats.pending.spotlights, to: '/admin/spotlight',       tone: 'tone-pink',   icon: Star },
    { label: 'Fraud flags',     count: stats.pending.fraud,      to: '/admin/fraud',           tone: 'tone-red',    icon: ShieldAlert },
  ] : [];

  return (
    <motion.div 
      initial="hidden"
      animate="show"
      variants={containerVariants}
      className="max-w-7xl mx-auto pb-12"
    >
      {/* Page header */}
      <div className="page-header flex justify-between items-end">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Platform overview and operations</p>
        </div>
        {stats && (
          <span className="badge badge-accent text-[0.8125rem] px-3 py-1">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            {stats.users.today_active.toLocaleString()} interactions today
          </span>
        )}
      </div>

      {/* KPI cards */}
      <motion.div variants={containerVariants} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {[
          { label: 'Total users',   value: stats?.totals.users,        icon: Users,      tone: 'tone-blue' },
          { label: 'Vendors',       value: stats?.totals.vendors,      icon: Store,      tone: 'tone-green' },
          { label: 'Active offers', value: stats?.totals.offers,       icon: Tag,        tone: 'tone-orange' },
          { label: 'Interactions',  value: stats?.totals.interactions, icon: Activity,   tone: 'tone-purple' },
          { label: 'Revenue',       value: stats ? `₹${stats.totals.revenue.toLocaleString()}` : '–', icon: DollarSign, tone: 'tone-green' },
          { label: 'New users / mo',value: stats?.users.this_month,    icon: TrendingUp, tone: 'tone-cyan' },
        ].map(({ label, value, icon: Icon, tone }) => (
          <motion.div key={label} variants={cardVariants} className="card p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`tone ${tone} w-8 h-8 rounded-full`}>
                <Icon size={16} />
              </div>
              <span className="text-sm text-[var(--text-secondary)] truncate">{label}</span>
            </div>
            <div className="stat-value">
              {loading ? (
                <div className="h-7 w-16 skeleton my-1" />
              ) : typeof value === 'number' ? (
                value.toLocaleString()
              ) : (
                value ?? '–'
              )}
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Main Charts & Demographics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Signups chart */}
        <motion.div variants={cardVariants} className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-medium text-[var(--text)]">User registrations</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">Last 7 days</p>
            </div>
            {stats && <TrendChip v={stats.users.growth_pct} />}
          </div>
          <div className="h-[160px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={signupData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="signupGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="var(--primary)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} opacity={0.6} />
                <XAxis 
                  dataKey="day" 
                  tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} 
                  axisLine={false} 
                  tickLine={false} 
                />
                <YAxis 
                  tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} 
                  axisLine={false} 
                  tickLine={false} 
                  allowDecimals={false} 
                />
                <Tooltip 
                  contentStyle={{ 
                    background: 'var(--surface)', 
                    border: '1px solid var(--border)', 
                    borderRadius: '8px', 
                    boxShadow: 'var(--elev-2)', 
                    fontSize: '0.75rem',
                    color: 'var(--text)'
                  }} 
                />
                <Area 
                  type="monotone" 
                  dataKey="users" 
                  stroke="var(--primary)" 
                  fill="url(#signupGrad)" 
                  strokeWidth={2} 
                  dot={{ r: 3, stroke: 'var(--primary)', strokeWidth: 1.5, fill: 'var(--surface)' }} 
                  activeDot={{ r: 6, stroke: 'var(--primary)', strokeWidth: 2, fill: 'var(--surface)' }}
                  name="New Users" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Role breakdown */}
        <motion.div variants={cardVariants} className="card p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-medium text-[var(--text)] mb-0.5">Users by role</h3>
            <p className="text-sm text-[var(--text-secondary)] mb-5">Share of all accounts</p>
            {stats ? (
              <div className="space-y-4">
                {Object.entries(stats.users.role_breakdown).map(([role, cnt]) => {
                  const pct = Math.round(cnt / (stats.totals.users || 1) * 100);
                  const roleColor: Record<string, string> = {
                    user: '#1A73E8',
                    vendor: '#1E8E3E',
                    admin: '#D93025',
                  };
                  return (
                    <div key={role} className="group">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="capitalize text-sm text-[var(--text)] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ background: roleColor[role] ?? '#80868B' }}></span>
                          {role}s
                        </span>
                        <span className="text-sm text-[var(--text-secondary)]">{cnt} ({pct}%)</span>
                      </div>
                      <div className="h-1.5 bg-[var(--surface-3)] rounded-full overflow-hidden">
                        <motion.div 
                          className="h-full rounded-full"
                          style={{ background: roleColor[role] ?? '#80868B' }} 
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4 py-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between">
                      <div className="h-3 w-16 skeleton" />
                      <div className="h-3 w-10 skeleton" />
                    </div>
                    <div className="h-2 w-full skeleton" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Pending actions section */}
      <h2 className="text-base font-medium text-[var(--text)] mb-3">Needs attention</h2>
      <motion.div variants={containerVariants} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
        {pendingAlerts.map(({ label, count, to, tone, icon: Icon }) => {
          const hasActions = count > 0;
          return (
            <MotionLink
              key={to}
              to={to}
              variants={cardVariants}
              className="card card-hover p-4 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between">
                <div className={`tone ${tone} w-8 h-8 rounded-full`}>
                  <Icon size={16} />
                </div>
                {hasActions
                  ? <span className="badge badge-danger">{count} pending</span>
                  : <span className="badge badge-neutral">All clear</span>}
              </div>
              <div className="stat-value">{count}</div>
              <div className="text-sm text-[var(--text-secondary)] truncate flex items-center gap-1">
                {label} <ChevronRight size={14} className="opacity-60" />
              </div>
            </MotionLink>
          );
        })}
      </motion.div>

      {/* Recents row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Recent users */}
        <motion.div variants={cardVariants} className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-medium text-[var(--text)]">New users</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">Most recent sign-ups</p>
            </div>
            {stats && stats.totals.users > (stats.recent_users?.length ?? 0) && (
              <Link to="/admin/users" className="btn btn-ghost btn-sm text-[var(--primary)]">
                View all
              </Link>
            )}
          </div>
          <div className="divide-y divide-[var(--border)]/60">
            {stats ? (
              (stats.recent_users ?? []).map((u) => {
                const roleBadge: Record<string, string> = {
                  admin: 'badge-danger',
                  vendor: 'badge-accent',
                  user: 'badge-primary'
                };
                const initialTone: Record<string, string> = {
                  admin: 'tone-red',
                  vendor: 'tone-green',
                  user: 'tone-blue'
                };
                return (
                  <div key={u.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className={`tone ${initialTone[u.role] ?? 'tone-gray'} w-9 h-9 rounded-full font-medium text-sm`}>
                      {u.name[0]?.toUpperCase() ?? 'U'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{u.name}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{u.email}</p>
                    </div>
                    <span className={`badge ${roleBadge[u.role] ?? 'badge-neutral'} capitalize`}>
                      {u.role}
                    </span>
                  </div>
                );
              })
            ) : (
              [1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3 py-3.5 border-b border-[var(--border)]/60 last:border-0">
                  <div className="w-9 h-9 rounded-full skeleton flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-1/3 skeleton" />
                    <div className="h-2.5 w-1/2 skeleton" />
                  </div>
                  <div className="h-5 w-12 rounded-full skeleton" />
                </div>
              ))
            )}
          </div>
        </motion.div>

        {/* Recent vendors */}
        <motion.div variants={cardVariants} className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-medium text-[var(--text)]">New vendors</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">Awaiting review or recently activated</p>
            </div>
            {stats && stats.totals.vendors > (stats.recent_vendors?.length ?? 0) && (
              <Link to="/admin/vendors" className="btn btn-ghost btn-sm text-[var(--primary)]">
                View all
              </Link>
            )}
          </div>
          <div className="divide-y divide-[var(--border)]/60">
            {stats ? (
              (stats.recent_vendors ?? []).map((v) => {
                const statusBadge: Record<string, string> = {
                  approved: 'badge-accent',
                  pending_review: 'badge-warning',
                  rejected: 'badge-danger'
                };
                return (
                  <div key={v.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="tone tone-green w-9 h-9 rounded-full font-medium text-sm">
                      {v.business_name[0]?.toUpperCase() ?? 'V'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{v.business_name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-xs text-[var(--text-muted)] truncate max-w-[150px] sm:max-w-none">{v.email}</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--border)] flex-shrink-0" />
                        <span className="text-xs text-[var(--text-secondary)] capitalize flex-shrink-0">{v.subscription_plan}</span>
                      </div>
                    </div>
                    <span className={`badge ${statusBadge[v.status] ?? 'badge-neutral'}`}>
                      {v.status.replace('_', ' ')}
                    </span>
                  </div>
                );
              })
            ) : (
              [1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3 py-3.5 border-b border-[var(--border)]/60 last:border-0">
                  <div className="w-9 h-9 rounded-full skeleton flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-1/3 skeleton" />
                    <div className="h-2.5 w-1/2 skeleton" />
                  </div>
                  <div className="h-5 w-16 rounded-full skeleton" />
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>

      {/* Broadcast Section */}
      <motion.div variants={cardVariants} className="card p-5 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="tone tone-orange w-9 h-9 rounded-full">
            <Bell size={17} />
          </div>
          <div>
            <h3 className="text-base font-medium text-[var(--text)]">Broadcast notification</h3>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">Send a push notification to users right away</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="flex flex-col gap-1.5">
            <label className="label mb-0">Title</label>
            <input className="input" placeholder="Enter notification title..." value={broadcast.title}
              onChange={(e) => setBroadcast((b) => ({ ...b, title: e.target.value }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="label mb-0">Audience</label>
            <select className="input" value={broadcast.target}
              onChange={(e) => setBroadcast((b) => ({ ...b, target: e.target.value }))}>
              <option value="all">All Registered Users</option>
              <option value="user">Consumers Only</option>
              <option value="vendor">Vendors Only</option>
              <option value="admin">Platform Admins Only</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5 justify-end">
            <button
              onClick={handleBroadcast}
              disabled={sending}
              className="btn btn-primary w-full"
            >
              {sending ? 'Sending…' : 'Send broadcast'}
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="label mb-0">Message</label>
          <textarea className="input w-full resize-none min-h-[80px]" rows={3} placeholder="Compose message body. Keep it concise for better visibility..."
            value={broadcast.message}
            onChange={(e) => setBroadcast((b) => ({ ...b, message: e.target.value }))} />
        </div>
      </motion.div>

      {/* Quick Nav Section */}
      <h2 className="text-base font-medium text-[var(--text)] mb-3">Shortcuts</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/admin/users',           icon: Users,       label: 'Users',           tone: 'tone-blue' },
          { to: '/admin/vendors',         icon: Store,       label: 'Vendors',         tone: 'tone-green' },
          { to: '/admin/all-offers',      icon: Tag,         label: 'All offers',      tone: 'tone-orange' },
          { to: '/admin/spotlight',       icon: Star,        label: 'Spotlight',       tone: 'tone-pink' },
          { to: '/admin/vendor-requests', icon: Store,       label: 'Vendor requests', tone: 'tone-amber' },
          { to: '/admin/support-tickets', icon: LifeBuoy,    label: 'Support tickets', tone: 'tone-cyan' },
          { to: '/admin/banner-ads',      icon: Image,       label: 'Banner ads',      tone: 'tone-purple' },
          { to: '/admin/fraud',           icon: ShieldAlert, label: 'Fraud center',    tone: 'tone-red' },
        ].map(({ to, icon: Icon, label, tone }) => (
          <Link
            key={to}
            to={to}
            className="card card-hover px-4 py-3 flex items-center gap-3"
          >
            <div className={`tone ${tone} w-9 h-9 rounded-full`}>
              <Icon size={17} />
            </div>
            <span className="text-sm font-medium text-[var(--text)] leading-snug">{label}</span>
          </Link>
        ))}
      </div>
    </motion.div>
  );
}
