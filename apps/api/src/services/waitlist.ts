import { conflict, notFound } from '../lib/errors.js';
import { Alumnus, MentorCapacity, Mentorship, MentorshipRequest, StudentProfile, User, Waitlist } from '../models/index.js';
import type { Viewer } from '../serializers/index.js';
import { isAccepting } from './capacity.js';
import { notify } from './notify.js';

/** A student joins a mentor's waitlist. Only possible while the mentor can't take requests. */
export async function joinWaitlist(viewer: Viewer, alumnusId: string) {
  const student = await StudentProfile.findOne({ user: viewer.id });
  if (!student) throw notFound('Student profile');
  const alumnus = await Alumnus.findById(alumnusId).lean();
  if (!alumnus || alumnus.verificationStatus !== 'verified' || !alumnus.mentorOptIn || !(await User.exists({ _id: alumnus.user, status: 'active' }))) throw notFound('Mentor');
  if (await Mentorship.exists({ student: student._id, alumnus: alumnus._id, status: 'active' })) throw conflict('already_mentored', 'This mentor is already mentoring you');
  const [cap, pending] = await Promise.all([MentorCapacity.findOne({ alumnus: alumnus._id }).lean(), MentorshipRequest.countDocuments({ alumnus: alumnus._id, status: 'pending' })]);
  if (isAccepting(cap, pending)) throw conflict('mentor_available', 'This mentor is open for requests right now, so you can send one instead of waiting.');
  await Waitlist.updateOne({ student: student._id, alumnus: alumnus._id }, { $setOnInsert: { student: student._id, alumnus: alumnus._id } }, { upsert: true });
}

export async function leaveWaitlist(viewer: Viewer, alumnusId: string) {
  const student = await StudentProfile.findOne({ user: viewer.id }).select('_id').lean();
  if (student) await Waitlist.deleteOne({ student: student._id, alumnus: alumnusId });
}

export async function isOnWaitlist(studentId: unknown, alumnusId: unknown) {
  return !!(await Waitlist.exists({ student: studentId, alumnus: alumnusId }));
}

/** A student who sent a request or started mentoring no longer needs to wait. */
export async function clearWaitlist(studentId: unknown, alumnusId: unknown) {
  await Waitlist.deleteOne({ student: studentId, alumnus: alumnusId });
}

/**
 * Called whenever a mentor may have room again (a mentorship ended, capacity raised, a pause ended).
 * Tells the longest-waiting students, as many as there are free places, that they can send a request now.
 */
export async function notifyWaitlist(alumnusId: unknown): Promise<number> {
  const [cap, pending] = await Promise.all([MentorCapacity.findOne({ alumnus: alumnusId }).lean(), MentorshipRequest.countDocuments({ alumnus: alumnusId, status: 'pending' })]);
  if (!cap || !isAccepting(cap, pending)) return 0;
  const room = Math.min(cap.maxMentees - cap.activeCount, (cap.maxPendingRequests ?? 5) - pending);
  if (room < 1) return 0;
  const waiting = await Waitlist.find({ alumnus: alumnusId, notifiedAt: { $exists: false } }).sort({ createdAt: 1 }).limit(room).lean();
  if (!waiting.length) return 0;
  const mentor = await Alumnus.findById(alumnusId).populate('user', 'name').lean();
  const name = (mentor?.user as any)?.name ?? 'A mentor you were waiting for';
  let n = 0;
  for (const w of waiting) {
    const claimed = await Waitlist.findOneAndUpdate({ _id: w._id, notifiedAt: { $exists: false } }, { $set: { notifiedAt: new Date() } });
    if (!claimed) continue;
    const student = await StudentProfile.findById(w.student).select('user').lean();
    if (!student) continue;
    await notify(student.user, 'waitlist_open', {
      title: `${name} has a place open`,
      body: 'You asked to be told when this mentor could take a new mentee. Send your request soon, since the place goes to whoever asks first.',
      link: `/mentors/${alumnusId}`,
      actions: [{ label: 'View mentor', href: `/mentors/${alumnusId}` }],
    });
    n++;
  }
  return n;
}
