'use client';
import { BarChart3, Download, Printer, RotateCcw, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Card, ErrorBox, PageHeader, PageLoader, Stat, cx } from '@/components/ui';
import { DECLINE_LABELS, fmtDate } from '@/lib/format';
import { useApi } from '@/lib/hooks';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
type Point = { month: string; count: number };

/** "2026-06" → "Jun 26". */
const monthLabel = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return `${MONTHS[(mo || 1) - 1]} ${String(y).slice(2)}`;
};

/** Every month from the earliest to the latest in either series, so both charts share one time axis. */
function monthAxis(...series: Point[][]): string[] {
  const all = series.flat().map((p) => p.month).sort();
  if (!all.length) return [];
  const [y0, m0] = all[0].split('-').map(Number);
  const [y1, m1] = all[all.length - 1].split('-').map(Number);
  const out: string[] = [];
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m++) {
    if (m > 12) {
      m = 1;
      y++;
      if (y > y1 || (y === y1 && m > m1)) break;
    }
    out.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return out;
}

/** Hours as "5 h", or "2.4 days" once it passes two days. */
const duration = (h: number | null | undefined) => (h == null ? '—' : h >= 48 ? `${Math.round((h / 24) * 10) / 10} d` : `${h} h`);

/** False on the first paint, true just after, so a CSS transition can grow bars from zero. */
function useGrown() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 30);
    return () => clearTimeout(t);
  }, []);
  return on;
}

/** A thin progress bar that fills on load (CSS transition, so it always appears). */
function Meter({ value, max = 100, className = 'bg-brand-600' }: { value: number; max?: number; className?: string }) {
  const on = useGrown();
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-900/[0.08]">
      <div className={cx('h-full rounded-full transition-[width] duration-700 ease-out', className)} style={{ width: on ? `${pct}%` : 0 }} />
    </div>
  );
}

function MonthBars({ axis, data, label, unit }: { axis: string[]; data: Point[]; label: string; unit: string }) {
  const on = useGrown();
  const by = new Map(data.map((d) => [d.month, d.count]));
  const values = axis.map((m) => by.get(m) ?? 0);
  const total = values.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...values);
  if (!axis.length || total === 0) return <p className="muted py-10 text-center">Nothing recorded in this range.</p>;
  return (
    <div>
      <div className="mb-3 flex items-baseline gap-1.5">
        <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{total}</span>
        <span className="text-[13px] text-ink-500">{unit} in total</span>
      </div>
      <div className="relative">
        {/* faint guide lines */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-5 flex h-40 flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="border-t border-dashed border-ink-900/[0.08]" />
          ))}
        </div>
        <div className="relative flex h-[184px] items-stretch gap-2" role="img" aria-label={`${label}: ${axis.map((m, i) => `${monthLabel(m)} ${values[i]}`).join(', ')}`}>
          {axis.map((m, i) => (
            <div key={m} className="group flex min-w-0 flex-1 flex-col justify-end">
              <div className="mb-1 text-center text-[11px] font-medium tabular-nums text-ink-600">{values[i] || ''}</div>
              <div className="flex h-40 items-end">
                <div
                  className={cx('w-full rounded-t-lg transition-[height,background-color] duration-700 ease-out', values[i] ? 'bg-brand-500 group-hover:bg-brand-600' : 'bg-ink-900/[0.07]')}
                  style={{ height: on ? (values[i] ? `${(values[i] / max) * 100}%` : 3) : 0, transitionDelay: `${i * 40}ms` }}
                  title={`${monthLabel(m)}: ${values[i]}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex gap-2 border-t border-ink-900/[0.08] pt-2">
        {axis.map((m) => (
          <span key={m} className="min-w-0 flex-1 truncate text-center text-[11px] text-ink-500">
            {monthLabel(m)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 first:mt-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="h2">{title}</h2>
        {hint && <p className="text-[13px] text-ink-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Rating({ label, who, value }: { label: string; who: string; value?: { avg: number; responses: number } }) {
  return (
    <div className="rounded-2xl bg-ink-900/[0.035] p-4">
      <div className="text-[12px] font-medium text-ink-500">{label}</div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-[32px] font-semibold leading-none tracking-[-0.035em] tabular-nums">{value?.avg?.toFixed(2) ?? '—'}</span>
        {value && <span className="text-[13px] text-ink-500">/ 5</span>}
      </div>
      {value && (
        <div className="mt-2 flex gap-0.5" aria-hidden>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={13} className={n <= Math.round(value.avg) ? 'fill-amber-400 text-amber-400' : 'text-ink-300'} />
          ))}
        </div>
      )}
      <div className="mt-2 text-[12px] text-ink-500">{value ? `${value.responses} ${who} ratings` : 'No ratings yet'}</div>
    </div>
  );
}

export default function AnalyticsPage() {
  const grown = useGrown();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const badRange = !!from && !!to && from > to;
  const qs = `from=${from}&to=${to}`;
  const { data, loading, error } = useApi<{ report: any }>(badRange ? null : `/analytics/programme?${qs}`);
  const pl = useApi<{ correlation: any }>('/analytics/placement');
  const r = data?.report;
  const c = pl.data?.correlation;
  const axis = useMemo(() => (r ? monthAxis(r.trends.mentorshipsStarted, r.trends.sessionsCompleted) : []), [r]);

  if (!r && loading) return <PageLoader />;
  if (!r) {
    return (
      <>
        <PageHeader icon={BarChart3} eyebrow="Insights" title="Programme report" />
        <ErrorBox message={error ?? 'The report could not be loaded.'} />
      </>
    );
  }

  const engagementTotal = r.engagement.healthy + r.engagement.atRisk + r.engagement.lapsed;
  const engagement = [
    { label: 'Healthy', value: r.engagement.healthy, dot: 'bg-ok-400' },
    { label: 'At risk', value: r.engagement.atRisk, dot: 'bg-amber-500' },
    { label: 'Lapsed', value: r.engagement.lapsed, dot: 'bg-red-500' },
  ];
  const declines: { reason: string; count: number }[] = r.requests.declineReasons ?? [];
  const declineMax = Math.max(1, ...declines.map((d) => d.count));

  return (
    <>
      <PageHeader
        icon={BarChart3}
        eyebrow="Insights"
        title="Programme report"
        subtitle="Participation, sessions, goals and outcomes. Aggregate data only, with no personal contact details."
        actions={
          <div className="flex gap-2 print:hidden">
            <a className="btn-secondary" href={`/api/analytics/programme.csv?${qs}`}>
              <Download size={15} /> Export CSV
            </a>
            <button className="btn-secondary" onClick={() => window.print()}>
              <Printer size={15} /> Print
            </button>
          </div>
        }
      />

      <div className="card mb-8 flex flex-wrap items-end gap-x-4 gap-y-3 p-4 print:hidden">
        <label className="block">
          <span className="label mb-1">From</span>
          <input type="date" className="input w-auto" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="block">
          <span className="label mb-1">To</span>
          <input type="date" className="input w-auto" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className="btn-ghost" onClick={() => (setFrom(''), setTo(''))} disabled={!from && !to}>
          <RotateCcw size={14} /> Reset
        </button>
        <p className="ml-auto text-[13px] text-ink-500">
          {badRange ? (
            <span className="text-red-600">“From” must be on or before “To”.</span>
          ) : (
            <>
              Showing <span className="font-medium text-ink-800">{fmtDate(r.range.from)}</span> to <span className="font-medium text-ink-800">{fmtDate(r.range.to)}</span>
              {!from && !to && ' (last 12 months)'}
            </>
          )}
        </p>
      </div>

      <div className={cx('transition-opacity', loading && 'opacity-60')}>
        <Section title="Participation" hint="Who is taking part right now">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Student participation" value={`${r.participation.participationRate}%`} hint={`${r.participation.studentsMentored} of ${r.participation.students} students mentored`} />
            <Stat label="Mentor participation" value={`${r.participation.mentorParticipationRate}%`} hint={`${r.participation.mentorsActive} of ${r.participation.mentorsVerified} verified mentors`} />
            <Stat label="Active mentorships" value={r.participation.activeMentorships} hint={`${r.participation.mentorshipsStarted} started in this range`} />
            <Stat label="Mentor utilisation" value={`${r.utilisation.utilisationRate}%`} hint={`${r.utilisation.slotsUsed} of ${r.utilisation.slotsTotal} slots · ${r.utilisation.mentorsAtCapacity} mentors full`} />
          </div>
        </Section>

        <Section title="Requests, sessions & goals" hint="How well the programme converts interest into progress">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Request acceptance" value={`${r.requests.acceptanceRate}%`} hint={`${r.requests.total} requests · ${r.requests.expiryRate}% expired`} />
            <Stat label="Median response" value={duration(r.requests.medianResponseHours)} hint="Time for a mentor to reply" />
            <Stat label="Session completion" value={`${r.sessions.completionRate}%`} hint={`${r.sessions.completed} sessions held`} />
            <Stat label="Goal completion" value={`${r.goals.completionRate}%`} hint={`${r.goals.achieved} of ${r.goals.total} goals · ${r.goals.actionCompletionRate}% of actions done`} />
          </div>
        </Section>

        <Section title="Trends" hint="Per calendar month, same time axis">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Mentorships started">
              <MonthBars axis={axis} data={r.trends.mentorshipsStarted} label="Mentorships started per month" unit="mentorships" />
            </Card>
            <Card title="Sessions completed">
              <MonthBars axis={axis} data={r.trends.sessionsCompleted} label="Sessions completed per month" unit="sessions" />
            </Card>
          </div>
        </Section>

        <Section title="Health & satisfaction" hint="Active mentorships today, and feedback in this range">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Engagement">
              {engagementTotal === 0 ? (
                <p className="muted">No active mentorships.</p>
              ) : (
                <>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-ink-900/[0.08]" role="img" aria-label={engagement.map((e) => `${e.label} ${e.value}`).join(', ')}>
                    {engagement.map((e) => (
                      <div key={e.label} className={cx(e.dot, 'transition-[width] duration-700 ease-out')} style={{ width: grown ? `${(e.value / engagementTotal) * 100}%` : 0 }} />
                    ))}
                  </div>
                  <ul className="mt-5 space-y-3 text-sm">
                    {engagement.map((e) => (
                      <li key={e.label} className="flex items-center gap-3">
                        <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', e.dot)} />
                        <span className="flex-1">{e.label}</span>
                        <span className="tabular-nums text-ink-500">{Math.round((e.value / engagementTotal) * 100)}%</span>
                        <span className="w-8 text-right font-medium tabular-nums">{e.value}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="mt-5 border-t border-ink-100 pt-4 text-[13px] text-ink-600">
                {r.engagement.decayEvents} decay {r.engagement.decayEvents === 1 ? 'event' : 'events'} detected · {r.engagement.recoveries} {r.engagement.recoveries === 1 ? 'recovery' : 'recoveries'} after a nudge
              </p>
            </Card>

            <Card title="Satisfaction">
              <div className="grid grid-cols-2 gap-3">
                <Rating label="Students rate mentors" who="student" value={r.satisfaction.studentRatingOfMentors} />
                <Rating label="Mentors rate students" who="mentor" value={r.satisfaction.mentorRatingOfStudents} />
              </div>
              <div className="mt-5 border-t border-ink-100 pt-4">
                <div className="mb-3 text-[12px] font-medium text-ink-500">Why mentors declined requests</div>
                {declines.length === 0 ? (
                  <p className="muted">No declines in this range.</p>
                ) : (
                  <ul className="space-y-3 text-sm">
                    {declines.map((d) => (
                      <li key={d.reason}>
                        <div className="mb-1 flex justify-between gap-3">
                          <span>{DECLINE_LABELS[d.reason] ?? (d.reason === 'no_reason_given' ? 'No reason given' : d.reason)}</span>
                          <span className="tabular-nums font-medium">{d.count}</span>
                        </div>
                        <Meter value={d.count} max={declineMax} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          </div>
        </Section>

        {c && (
          <Section title="Mentoring and placement outcomes" hint="Correlation, not causation">
            <Card>
              <div className="grid gap-8 md:grid-cols-2">
                <div className="grid grid-cols-2 gap-3 self-start">
                  <Stat label="Placed: mentored" value={`${c.mentored.placementRate}%`} hint={`${c.mentored.students} students`} tone="good" />
                  <Stat label="Placed: not mentored" value={`${c.notMentored.placementRate}%`} hint={`${c.notMentored.students} students`} />
                </div>
                <div>
                  <div className="mb-3 text-[12px] font-medium text-ink-500">Placement rate by sessions attended</div>
                  <ul className="space-y-3.5">
                    {c.bySessions.map((b: any) => (
                      <li key={b.bucket}>
                        <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                          <span>{b.bucket}</span>
                          <span className="tabular-nums text-ink-600">
                            <span className="font-medium text-ink-900">{b.placementRate}%</span> placed · n={b.students}
                            {b.students > 0 && b.students < 5 && <span className="ml-1.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800">small sample</span>}
                          </span>
                        </div>
                        <Meter value={b.placementRate} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="mt-6 border-t border-ink-100 pt-4 text-xs text-ink-500">{c.note}</p>
            </Card>
          </Section>
        )}
      </div>
    </>
  );
}
