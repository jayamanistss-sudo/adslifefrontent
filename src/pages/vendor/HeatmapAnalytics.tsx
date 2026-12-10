import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Store, Lightbulb, Lock } from 'lucide-react';
import BackButton from '../../components/BackButton';
import { ErrorState, EmptyState } from '../../components/ui/EmptyState';
import { endpoints } from '../../utils/api';
import type { HeatmapData } from '../../types';
import { useVendorId } from '../../hooks/useVendorId';
import { useCachedApi } from '../../hooks/useCachedApi';

type Days = 7 | 30 | 90;

// Backend rows are Sunday-first (Postgres DOW); show Monday-first.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG  = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
// Fill strength per intensity level (0 = no activity).
const LEVEL_MIX = [0, 22, 45, 70, 100];

const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const hourTick  = (h: number) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`;

function levelFor(count: number, max: number) {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.ceil((count / max) * 4));
}

function cellBg(level: number) {
  return level === 0
    ? 'var(--surface-2)'
    : `color-mix(in srgb, var(--primary) ${LEVEL_MIX[level]}%, var(--surface))`;
}

/** Always a 7×24 grid, whatever shape (or stale cache) the API hands back. */
function normalize(raw: HeatmapData | null): number[][] {
  const rows = Array.isArray(raw?.heatmap) ? raw.heatmap : [];
  return Array.from({ length: 7 }, (_, d) =>
    HOURS.map((h) => Number(Array.isArray(rows[d]) ? rows[d][h] : 0) || 0),
  );
}

function summarize(grid: number[][]) {
  const dayTotals  = grid.map((row) => row.reduce((s, n) => s + n, 0));
  const hourTotals = HOURS.map((h) => grid.reduce((s, row) => s + row[h], 0));
  const total = dayTotals.reduce((s, n) => s + n, 0);

  let max = 0, bestDay = 0, bestHour = 0;
  grid.forEach((row, d) => row.forEach((n, h) => {
    if (n > max) { max = n; bestDay = d; bestHour = h; }
  }));

  const busiestDay = dayTotals.indexOf(Math.max(...dayTotals));
  const peakHour   = hourTotals.indexOf(Math.max(...hourTotals));
  return { total, max, bestDay, bestHour, busiestDay, peakHour };
}

export default function HeatmapAnalytics() {
  const vendorId = useVendorId();
  const [days, setDays] = useState<Days>(30);

  const { data, loading, error } = useCachedApi<HeatmapData>(
    vendorId ? endpoints.heatmap(vendorId, days) : '',
  );

  if (!vendorId) return (
    <div className="pb-6">
      <BackButton to="/vendor/dashboard" />
      <EmptyState
        icon="🏪"
        title="You don't have a vendor account yet"
        description="Apply as a vendor to see when customers engage with your offers."
        action={<Link to="/become-vendor" className="btn btn-primary btn-sm"><Store size={16} /> Apply as Vendor</Link>}
      />
    </div>
  );

  const grid = normalize(data);
  const s = summarize(grid);
  const hasData = s.total > 0;

  const stats = [
    { label: 'Interactions',  value: hasData ? s.total.toLocaleString('en-IN') : '0' },
    { label: 'Busiest day',   value: hasData ? DAY_LONG[s.busiestDay] : '—' },
    { label: 'Peak hour',     value: hasData ? `${hourLabel(s.peakHour)} – ${hourLabel((s.peakHour + 1) % 24)}` : '—' },
    { label: 'Best time slot', value: hasData ? `${DAY_SHORT[s.bestDay]}, ${hourLabel(s.bestHour)}` : '—' },
  ];

  return (
    <div className="pb-6">
      <BackButton to="/vendor/dashboard" />

      <div className="page-header flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--primary-light)' }}>
            <Flame size={20} style={{ color: 'var(--primary)' }} />
          </div>
          <div>
            <h1 className="page-title">Customer heatmap</h1>
            <p className="page-subtitle">When customers view, save and redeem your offers</p>
          </div>
        </div>
        <div className="segmented-control" role="group" aria-label="Date range">
          {([7, 30, 90] as Days[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`segmented-item ${days === d ? 'active' : ''}`}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>

      {error && /plan/i.test(error) ? (
        // 403 from the plan-feature gate (analytics_saves_clicks)
        <EmptyState
          icon={<Lock size={28} />}
          title="Customer heatmap isn't in your current plan"
          description="Upgrade to see which days and hours your customers engage with your offers."
          action={<Link to="/vendor/select-plan" className="btn btn-primary btn-sm">See plans</Link>}
        />
      ) : error ? (
        <ErrorState description={error} />
      ) : (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {stats.map((st) => (
              <div key={st.label} className="stat-card p-4">
                <div className="text-xs text-[var(--text-muted)]">{st.label}</div>
                {loading && !data
                  ? <div className="skeleton h-6 w-24 mt-1" />
                  : <div className="stat-value text-lg sm:text-xl">{st.value}</div>}
              </div>
            ))}
          </div>

          {/* Weekday × hour grid */}
          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <h2 className="gsection-title">Activity by day and hour</h2>
              <span className="text-xs text-[var(--text-muted)]">Last {days} days · IST</span>
            </div>

            {loading && !data ? (
              <div className="skeleton h-64 w-full" />
            ) : !hasData ? (
              <EmptyState
                compact
                icon={<Flame size={28} />}
                title={`No customer activity in the last ${days} days`}
                description="Views, saves and redemptions of your offers will show up here."
              />
            ) : (
              <>
                <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                  <div
                    className="grid gap-[3px] min-w-[600px]"
                    style={{ gridTemplateColumns: '2.75rem repeat(24, minmax(0, 1fr))' }}
                    role="img"
                    aria-label={`Weekly activity heatmap. Busiest: ${DAY_LONG[s.bestDay]} at ${hourLabel(s.bestHour)} with ${s.max} interactions.`}
                  >
                    {DAY_ORDER.map((d) => (
                      <div key={d} className="contents">
                        <div className="text-xs text-[var(--text-muted)] flex items-center" aria-hidden>{DAY_SHORT[d]}</div>
                        {HOURS.map((h) => {
                          const n = grid[d][h];
                          const level = levelFor(n, s.max);
                          return (
                            <div
                              key={h}
                              aria-hidden
                              title={`${DAY_SHORT[d]} ${hourLabel(h)} · ${n} interaction${n === 1 ? '' : 's'}`}
                              className="h-7 sm:h-8 rounded-[4px] transition-transform hover:scale-110"
                              style={{ background: cellBg(level) }}
                            />
                          );
                        })}
                      </div>
                    ))}
                    {/* Hour axis */}
                    <div aria-hidden />
                    {HOURS.map((h) => (
                      <div key={h} aria-hidden className="text-[10px] text-[var(--text-muted)] text-center pt-1">
                        {h % 3 === 0 ? hourTick(h) : ''}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                    <Lightbulb size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--warning)' }} />
                    <span>
                      Customers are most active on <b className="font-medium text-[var(--text)]">{DAY_LONG[s.bestDay]}s around {hourLabel(s.bestHour)}</b>.
                      Publish new offers or flash deals shortly before then.
                    </span>
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]" aria-hidden>
                    <span>Less</span>
                    {LEVEL_MIX.map((_, lvl) => (
                      <span key={lvl} className="w-3.5 h-3.5 rounded-[3px]" style={{ background: cellBg(lvl) }} />
                    ))}
                    <span>More</span>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
