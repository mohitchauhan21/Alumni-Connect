import { AvailabilityWindow, Mentorship, Session } from '../models/index.js';

const MIN_MS = 60_000;
const STEP_MIN = 30;
/** Slots start at least this long from now, so a mentor is never booked at short notice. */
const LEAD_MS = 2 * 60 * MIN_MS;

/** Minutes the timezone is ahead of UTC at this instant. Falls back to 0 for an unknown timezone name. */
function offsetMinutes(tz: string, at: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
    return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / MIN_MS);
  } catch {
    return 0;
  }
}

/** The instant at which the wall clock in `tz` reads y-m-d plus `minute` minutes. */
function localToUtc(tz: string, y: number, m: number, d: number, minute: number): Date {
  const naive = Date.UTC(y, m, d, 0, 0) + minute * MIN_MS;
  let t = naive - offsetMinutes(tz, new Date(naive)) * MIN_MS;
  t = naive - offsetMinutes(tz, new Date(t)) * MIN_MS; // second pass settles daylight-saving edges
  return new Date(t);
}

function localDate(tz: string, at: Date): { y: number; m: number; d: number } {
  const o = offsetMinutes(tz, at);
  const x = new Date(at.getTime() + o * MIN_MS);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate() };
}

export type FreeSlot = { start: string; end: string };

/**
 * Times a mentor has published as available, cut into sessions of `minutes`, minus anything they already
 * have booked or held for payment. Slots start on the half hour of each window. Nothing here reveals
 * who the mentor is meeting: only that the time is taken.
 */
export async function freeSlots(alumnusId: unknown, minutes: number, days: number, now = new Date()): Promise<{ hasAvailability: boolean; slots: FreeSlot[] }> {
  const windows = await AvailabilityWindow.find({ alumnus: alumnusId }).lean();
  if (!windows.length) return { hasAvailability: false, slots: [] };

  const horizon = new Date(now.getTime() + (days + 1) * 24 * 60 * MIN_MS);
  const ms = await Mentorship.find({ alumnus: alumnusId }).select('_id').lean();
  const booked = await Session.find({
    mentorship: { $in: ms.map((m) => m._id) },
    status: { $in: ['scheduled', 'awaiting_payment'] },
    scheduledEnd: { $gt: now },
    scheduledStart: { $lt: horizon },
  })
    .select('scheduledStart scheduledEnd')
    .lean();
  const taken = booked.map((b) => [b.scheduledStart!.getTime(), b.scheduledEnd!.getTime()] as const);

  const earliest = now.getTime() + LEAD_MS;
  const out = new Map<number, FreeSlot>();
  for (const w of windows) {
    const tz = w.timezone || 'Asia/Kolkata';
    const first = localDate(tz, now);
    for (let i = 0; i <= days; i++) {
      const day = new Date(Date.UTC(first.y, first.m, first.d + i));
      if (day.getUTCDay() !== w.dayOfWeek) continue;
      const y = day.getUTCFullYear();
      const m = day.getUTCMonth();
      const d = day.getUTCDate();
      for (let min = w.startMinute; min + minutes <= w.endMinute; min += STEP_MIN) {
        const start = localToUtc(tz, y, m, d, min);
        const end = new Date(start.getTime() + minutes * MIN_MS);
        if (start.getTime() < earliest || start.getTime() > horizon.getTime()) continue;
        if (taken.some(([a, b]) => a < end.getTime() && b > start.getTime())) continue;
        out.set(start.getTime(), { start: start.toISOString(), end: end.toISOString() });
      }
    }
  }
  const slots = [...out.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v).slice(0, 60);
  return { hasAvailability: true, slots };
}
