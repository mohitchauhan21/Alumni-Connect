import { Feedback, Mentorship } from '../models/index.js';

/** A rating is only shown once at least this many students have given one, so no single student can be identified. */
export const MIN_RATINGS = 3;

export type Rating = { avg: number; count: number };

/** Average student rating per mentor, for mentors with at least MIN_RATINGS ratings. Keyed by alumnus id. */
export async function ratingsByAlumnus(alumnusIds: unknown[]): Promise<Map<string, Rating>> {
  const out = new Map<string, Rating>();
  if (!alumnusIds.length) return out;
  const ms = await Mentorship.find({ alumnus: { $in: alumnusIds } }).select('_id alumnus').lean();
  if (!ms.length) return out;
  const owner = new Map(ms.map((m) => [String(m._id), String(m.alumnus)]));
  const agg = await Feedback.aggregate([
    { $match: { fromRole: 'student', mentorship: { $in: ms.map((m) => m._id) } } },
    { $group: { _id: '$mentorship', sum: { $sum: '$rating' }, n: { $sum: 1 } } },
  ]);
  const tot = new Map<string, { sum: number; n: number }>();
  for (const g of agg) {
    const a = owner.get(String(g._id));
    if (!a) continue;
    const t = tot.get(a) ?? { sum: 0, n: 0 };
    t.sum += g.sum;
    t.n += g.n;
    tot.set(a, t);
  }
  for (const [a, t] of tot) if (t.n >= MIN_RATINGS) out.set(a, { avg: Math.round((t.sum / t.n) * 10) / 10, count: t.n });
  return out;
}
