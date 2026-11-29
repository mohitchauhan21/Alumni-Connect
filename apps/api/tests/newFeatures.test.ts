/**
 * Waitlist, ratings on mentor cards, offering tags, free-slot scheduling and session recaps.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Feedback, InstitutionRecord, MentorCapacity, Mentorship, Notification, Session } from '../src/models/index.js';
import { api, auth, clearDb, makeMentor, makeStaff, makeStudent, setSettings, startDb, stopDb } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await setSettings({ 'throttle.maxActiveMentorshipsPerStudent': 5 });
});

async function pair(mentorOpts: Parameters<typeof makeMentor>[0] = {}) {
  const mentor = await makeMentor(mentorOpts);
  const student = await makeStudent();
  const m = await Mentorship.create({ student: student.profile._id, alumnus: mentor.alumnus._id, status: 'active' });
  return { mentor, student, m };
}

describe('ratings on mentor cards', () => {
  it('shows an average only once at least three students have rated', async () => {
    const mentor = await makeMentor({ maxMentees: 10 });
    const viewer = await makeStudent();
    const rate = async (rating: number) => {
      const s = await makeStudent();
      const m = await Mentorship.create({ student: s.profile._id, alumnus: mentor.alumnus._id, status: 'ended' });
      await Feedback.create({ mentorship: m._id, from: s.user._id, fromRole: 'student', kind: 'closing', rating });
    };
    await rate(5);
    await rate(4);
    let res = await api().get('/api/mentors/search').set(auth(viewer.user));
    expect(res.body.mentors[0].rating).toBeNull();
    await rate(3);
    res = await api().get('/api/mentors/search').set(auth(viewer.user));
    expect(res.body.mentors[0].rating).toEqual({ avg: 4, count: 3 });
    const one = await api().get(`/api/mentors/${mentor.alumnus._id}`).set(auth(viewer.user));
    expect(one.body.mentor.rating).toEqual({ avg: 4, count: 3 });
  });
});

describe('offering tags', () => {
  it('a mentor can tag what they offer and students can filter by it', async () => {
    const a = await makeMentor({ name: 'Offers referrals', maxMentees: 5 });
    await makeMentor({ name: 'Offers nothing', maxMentees: 5 });
    const student = await makeStudent();
    const put = await api().put('/api/alumni/me').set(auth(a.user)).send({ offerings: ['referrals', 'mock_interviews'] });
    expect(put.status).toBe(200);
    const bad = await api().put('/api/alumni/me').set(auth(a.user)).send({ offerings: ['free_money'] });
    expect(bad.status).toBe(400);
    const res = await api().get('/api/mentors/search?offerings=referrals').set(auth(student.user));
    expect(res.body.mentors.map((m: any) => m.name)).toEqual(['Offers referrals']);
    expect(res.body.mentors[0].offerings).toEqual(['referrals', 'mock_interviews']);
  });
});

describe('waitlist', () => {
  it('only works while the mentor is unavailable, and notifies the student when a place opens', async () => {
    const mentor = await makeMentor({ maxMentees: 1 });
    const student = await makeStudent();
    const open = await api().post(`/api/mentors/${mentor.alumnus._id}/waitlist`).set(auth(student.user));
    expect(open.status).toBe(409);
    expect(open.body.error.code).toBe('mentor_available');

    await api().post('/api/mentors/me/pause').set(auth(mentor.user)).send({});
    const join = await api().post(`/api/mentors/${mentor.alumnus._id}/waitlist`).set(auth(student.user));
    expect(join.status).toBe(201);
    const profile = await api().get(`/api/mentors/${mentor.alumnus._id}`).set(auth(student.user));
    expect(profile.body.requestState.onWaitlist).toBe(true);

    await api().post('/api/mentors/me/resume').set(auth(mentor.user));
    const n = await Notification.find({ user: student.user._id, type: 'waitlist_open' }).lean();
    expect(n).toHaveLength(1);
    // told once per opening
    await api().post('/api/mentors/me/resume').set(auth(mentor.user));
    expect(await Notification.countDocuments({ user: student.user._id, type: 'waitlist_open' })).toBe(1);

    const leave = await api().delete(`/api/mentors/${mentor.alumnus._id}/waitlist`).set(auth(student.user));
    expect(leave.body.onWaitlist).toBe(false);
  });

  it('a mentorship ending frees a place and tells the longest-waiting student', async () => {
    const { mentor, m } = await pair({ maxMentees: 1 });
    await MentorCapacity.updateOne({ alumnus: mentor.alumnus._id }, { $set: { activeCount: 1 } });
    const waiting = await makeStudent();
    expect((await api().post(`/api/mentors/${mentor.alumnus._id}/waitlist`).set(auth(waiting.user))).status).toBe(201);
    const end = await api().post(`/api/mentorships/${m._id}/end`).set(auth(mentor.user)).send({ outcome: 'completed' });
    expect(end.status).toBe(200);
    expect(await Notification.countDocuments({ user: waiting.user._id, type: 'waitlist_open' })).toBe(1);
  });
});

describe('scheduling from availability', () => {
  it('offers only published, unbooked times in the mentor’s timezone', async () => {
    const { mentor, student, m } = await pair({ availability: 7 }); // every day 10:00–11:00 Asia/Kolkata
    const res = await api().get(`/api/mentorships/${m._id}/free-slots?minutes=45&days=7`).set(auth(student.user));
    expect(res.status).toBe(200);
    expect(res.body.hasAvailability).toBe(true);
    expect(res.body.slots.length).toBeGreaterThanOrEqual(6);
    for (const s of res.body.slots) {
      const start = new Date(s.start);
      expect(start.getUTCHours()).toBe(4); // 10:00 IST = 04:30 UTC
      expect(start.getUTCMinutes()).toBe(30);
      expect(new Date(s.end).getTime() - start.getTime()).toBe(45 * 60_000);
      expect(start.getTime()).toBeGreaterThan(Date.now());
    }
    // a session already booked at the first slot removes it
    const first = res.body.slots[0];
    const other = await makeStudent();
    const m2 = await Mentorship.create({ student: other.profile._id, alumnus: mentor.alumnus._id, status: 'active' });
    await Session.create({ mentorship: m2._id, proposedBy: other.user._id, status: 'scheduled', scheduledStart: new Date(first.start), scheduledEnd: new Date(first.end), title: 'Taken' });
    const after = await api().get(`/api/mentorships/${m._id}/free-slots?minutes=45&days=7`).set(auth(student.user));
    expect(after.body.slots.map((s: any) => s.start)).not.toContain(first.start);
    expect(after.body.slots.length).toBe(res.body.slots.length - 1);
  });

  it('says so when the mentor has published no availability', async () => {
    const { student, m } = await pair();
    const res = await api().get(`/api/mentorships/${m._id}/free-slots`).set(auth(student.user));
    expect(res.body).toEqual({ hasAvailability: false, slots: [] });
  });
});

describe('session recap', () => {
  it('sends the student the mentor’s summary and the open action items when a session is logged', async () => {
    const { mentor, student, m } = await pair();
    const s = await Session.create({
      mentorship: m._id,
      proposedBy: mentor.user._id,
      status: 'scheduled',
      scheduledStart: new Date(Date.now() - 30 * 60_000),
      scheduledEnd: new Date(Date.now() + 15 * 60_000),
      title: 'Mock interview',
    });
    await api().post(`/api/mentorships/${m._id}/actions`).set(auth(mentor.user)).send({ title: 'Rewrite the resume summary', assignee: 'student' });
    const done = await api().post(`/api/mentorships/${m._id}/sessions/${s._id}/complete`).set(auth(mentor.user)).send({ outcome: 'completed', summary: 'We covered system design basics.' });
    expect(done.status).toBe(200);
    const recap = await Notification.findOne({ user: student.user._id, type: 'session_recap' }).lean();
    expect(recap).toBeTruthy();
    expect(recap!.title).toContain('Mock interview');
    expect(recap!.body).toContain('We covered system design basics.');
    expect(recap!.body).toContain('Rewrite the resume summary');
    // the mentor does not get a recap of their own note
    expect(await Notification.countDocuments({ user: mentor.user._id, type: 'session_recap' })).toBe(0);
  });
});

describe('institution records pagination', () => {
  it('serves 50 records a page with totals, and a search resets the count', async () => {
    const aro = await makeStaff('aro');
    await InstitutionRecord.insertMany(
      Array.from({ length: 55 }, (_, i) => ({ rollNumber: `2020CS${String(i).padStart(3, '0')}`, fullName: i === 7 ? 'Zoya Unique' : `Person ${i}`, normalizedName: i === 7 ? 'zoya unique' : `person ${i}`, graduationYear: 2020, degree: 'B.Tech', department: 'Computer Science & Engineering' })),
    );
    const p1 = await api().get('/api/alumni/records').set(auth(aro));
    expect(p1.body).toMatchObject({ total: 55, matching: 55, page: 1, pageSize: 50, pages: 2 });
    expect(p1.body.records).toHaveLength(50);
    const p2 = await api().get('/api/alumni/records?page=2').set(auth(aro));
    expect(p2.body.records).toHaveLength(5);
    const found = await api().get('/api/alumni/records?q=zoya').set(auth(aro));
    expect(found.body).toMatchObject({ total: 55, matching: 1, pages: 1 });
    expect(found.body.records[0].fullName).toBe('Zoya Unique');
  });
});
