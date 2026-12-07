// TikTok creator outreach: find people who post ebike videos, check their profile, send each one first
// message offering a sponsorship. One message per creator, ever, and never a follow up. When a creator
// replies, the chat is a normal TikTok inbox chat and the agent answers it.
//
// The laptop runs a pinned outreach tab (extension/lib/tiktok-outreach-lane.js) and asks `outreachNext`
// for one step at a time, with the result of the step before: search, vet, send, or wait. Everything
// that decides when and to whom lives here: the hours (10:00 to 20:00 UK), the daily cap, the spacing,
// the vetting rules and the stop rules. The planner's own memory is the state row `state:outreach`.
import type { Env, OutreachSettings, Settings } from '../types';
import { alertOwner } from '../pipeline/alerts';
import { tiktokElsewhere } from '../pipeline/leader';
import { all, clip, one, run, stmt } from '../lib/db';
import { logEvent } from '../lib/events';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, londonDateTimeToTs, londonTime, MIN } from '../lib/time';

export type CreatorStatus = 'found' | 'vetted' | 'approved' | 'sending' | 'sent' | 'pending_request' | 'skipped' | 'failed' | 'replied';

export interface CreatorRow {
  handle: string; uid: string | null; nickname: string; followers: number | null; videos: number | null;
  term: string; video_url: string; caption: string; status: CreatorStatus; reason: string; sent_text: string | null;
  created_at: number; vetted_at: number | null; sent_at: number | null; replied_at: number | null; updated_at: number;
}

interface OutState {
  stopped_reason: string;
  stopped_at: number;
  alerted: boolean;
  fail_streak: number;
  no_button_streak: number;
  next_send_at: number;
  next_step_at: number;
  next_search_at: number;
  term_i: number;
  /** The step handed out and not answered yet: one at a time, whichever laptop asks. */
  step: { kind: 'search' | 'vet' | 'send'; key: string; device: string; at: number } | null;
}

const BLANK: OutState = { stopped_reason: '', stopped_at: 0, alerted: false, fail_streak: 0, no_button_streak: 0, next_send_at: 0, next_step_at: 0, next_search_at: 0, term_i: 0, step: null };

export const HOUR_CAP = 3;
export const MAX_PER_DAY = 15;
const VETTED_WAITING = 10;
const FOUND_WAITING = 20;
const SEARCH_GAP = 20 * MIN;
const STEP_TTL = 5 * MIN; // a step with no answer after this is given up (a send is never tried again)
const MIN_VIDEOS = 5;
const NO_BUTTON_STOP = 3;
const FAILS_STOP = 2;
// Attempts that count toward the caps: anything handed to the laptop to type, whatever came of it.
const ATTEMPTS = `('sending', 'sent', 'pending_request', 'failed', 'replied')`;
const CONTACTED = `('sending', 'sent', 'pending_request', 'replied')`;
export const NO_MESSAGES_REASON = 'This TikTok account cannot send messages to people';

const HANDLE = /^[a-z0-9._]{2,40}$/;
/** "@Jake.Rides", "/@jake.rides?lang=en" or a profile link -> "jake.rides", or '' when it is not a handle. */
export function normHandle(v: unknown): string {
  const h = String(v ?? '').trim().replace(/^.*\/@/, '').replace(/^@/, '').split(/[/?#]/)[0]!.trim().toLowerCase();
  return HANDLE.test(h) ? h : '';
}

const str = (v: unknown, max: number) => clip(typeof v === 'string' ? v : '', max);
const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** The first message for one creator. */
export function fillTemplate(template: string, nickname: string, handle: string): string {
  const name = nickname.trim() || handle;
  return template.replace(/\{name\}/g, name).trim();
}

/** Test mode only: the clock the planner reads (POST /api/test/outreach-clock). */
export async function outreachNow(env: Env, now: number): Promise<number> {
  if (env.ACX_TEST_MODE !== '1') return now;
  const t = await getState<number | null>(env.DB, 'test_outreach_now', null);
  return typeof t === 'number' ? t : now;
}

const dayStart = (now: number) => londonDateTimeToTs(londonTime(now).date, 0);

/** True when this person already has a TikTok chat with the shop, or was messaged before. */
async function contacted(db: D1Database, handle: string, uid: string | null): Promise<boolean> {
  const u = uid || '';
  const row = await one<{ x: number }>(db,
    `SELECT 1 AS x FROM conversations cv JOIN contacts ct ON ct.id = cv.contact_id
       WHERE cv.channel = 'tiktok' AND (ct.external_id = ?1 OR lower(ct.handle) = ?1
         OR (?2 != '' AND (cv.external_thread_id LIKE '%:' || ?2 || ':%' OR cv.external_thread_id LIKE '%:' || ?2)))
     UNION ALL
     SELECT 1 AS x FROM tt_creators WHERE status IN ${CONTACTED} AND (handle = ?1 OR (?2 != '' AND uid = ?2))
     LIMIT 1`, handle, u);
  return Boolean(row);
}

async function setRow(db: D1Database, handle: string, now: number, fields: Record<string, string | number | null>): Promise<void> {
  const keys = Object.keys(fields);
  await run(db, `UPDATE tt_creators SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE handle = ?`, ...keys.map((k) => fields[k]!), now, handle);
}

/** Stop everything until the owner presses Resume. Logged and told to the owner once. */
async function stop(env: Env, settings: Settings, st: OutState, reason: string, now: number): Promise<void> {
  if (st.stopped_reason) return;
  st.stopped_reason = clip(reason, 300);
  st.stopped_at = now;
  st.step = null;
  if (st.alerted) return;
  st.alerted = true;
  await logEvent(env.DB, { level: 'error', type: 'outreach_stopped', channel: 'tiktok', message: `Creator outreach stopped. ${st.stopped_reason}` });
  await alertOwner(env, settings, { kind: 'channel', title: 'Creator outreach stopped', body: `${st.stopped_reason}. Nothing more is sent until you press Resume.`, path: '/#/outreach' });
}

/** What TikTok showed instead of the page, in words the owner reads. */
function blockedReason(kind: string, notice: string): string {
  if (kind === 'captcha') return 'TikTok asked for a captcha on the outreach tab';
  if (kind === 'logged_out') return 'TikTok is logged out on the outreach tab';
  return notice ? `TikTok showed a warning: "${clip(notice, 160)}"` : 'TikTok showed a warning';
}

// Who we want (owner, 2026-12-07): a person who rides an ebike or a converted bike. Never a Surron or other
// electric dirt bike, never a scooter, never a shop or a company.
const NOT_EBIKE = /sur[\s-]?r[o0]n|talaria|stark\s?varg|\be?[\s-]?scooters?\b|dirt\s?bikes?|pit\s?bikes?|moto\s?cross|\bmx\b|\bmopeds?\b|motor\s?bikes?|motorcycles?|\bquads?\b|hover\s?board|one\s?wheel/i;
const COMPANY = /\b(shop|store|ltd|limited|official|dealer|dealership|wholesale|retailer|supplier|factory|manufacturer|showroom|for sale|we sell|dm to (?:order|buy)|order now|free shipping|rentals?|hire)\b|\.(?:com|co\.uk|shop|store)\b/i;
const EBIKE = /e[\s-]?bikes?|electric\s?(?:bike|bicycle|mtb|mountain)|e[\s-]?mtb|conversion|hub\s?motor|mid\s?drive|bafang|\b\d{3,4}\s?w\b|\b(?:48|52|60|72)\s?v\b/i;
/** Why this creator is not for us, or '' when they fit. Words only: no AI call, so it costs nothing. */
export function creatorMisfit(c: { handle?: string | null; nickname?: string | null; caption?: string | null; bio?: string | null }): string {
  const all = [c.handle, c.nickname, c.caption, c.bio].map((x) => String(x ?? '')).join(' \n ');
  if (NOT_EBIKE.test(all)) return 'A Surron, dirt bike or scooter, not an ebike';
  if (COMPANY.test([c.handle, c.nickname, c.bio].map((x) => String(x ?? '')).join(' \n '))) return 'Looks like a shop or a company';
  if (!EBIKE.test(all)) return 'No sign of an ebike in the video or the profile';
  return '';
}

interface StepResult {
  step?: unknown; handle?: unknown; term?: unknown; items?: unknown; blocked?: unknown; notice?: unknown;
  outcome?: unknown; reason?: unknown; text?: unknown;
  status_code?: unknown; uid?: unknown; nickname?: unknown; followers?: unknown; videos?: unknown;
  private?: unknown; seller?: unknown; organisation?: unknown; message_button?: unknown; data?: unknown; bio?: unknown; no_box?: unknown;
}

/** Store what the laptop found or did in the step before. */
async function takeResult(env: Env, settings: Settings, st: OutState, r: StepResult, now: number): Promise<void> {
  const db = env.DB;
  const o = settings.outreach;
  const kind = String(r.step ?? '');
  const handle = normHandle(r.handle);
  if (st.step && st.step.kind === kind && (kind === 'search' || st.step.key === handle)) st.step = null;
  st.next_step_at = now + rand(40_000, 90_000); // a person does not open a new page every second
  const blocked = typeof r.blocked === 'string' && r.blocked ? r.blocked : '';
  const notice = str(r.notice, 300);

  if (kind === 'search') {
    const items = (Array.isArray(r.items) ? r.items : []).slice(0, 40) as Record<string, unknown>[];
    const term = str(r.term, 60);
    const rows = items.map((it) => ({ handle: normHandle(it?.handle), video: str(it?.video_url, 300), caption: str(it?.caption, 300) })).filter((x) => x.handle);
    if (rows.length) {
      await db.batch(rows.map((x) => stmt(db,
        `INSERT OR IGNORE INTO tt_creators (handle, term, video_url, caption, status, reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        // A Surron or scooter video is dropped here, before its profile is ever opened.
        x.handle, term, x.video, x.caption, NOT_EBIKE.test(`${x.handle} ${x.caption}`) ? 'skipped' : 'found', NOT_EBIKE.test(`${x.handle} ${x.caption}`) ? 'A Surron, dirt bike or scooter, not an ebike' : '', now, now)));
    }
    if (blocked) await stop(env, settings, st, blockedReason(blocked, notice), now);
    return;
  }
  if (!handle) return;
  const row = await one<CreatorRow>(db, 'SELECT * FROM tt_creators WHERE handle = ?', handle);
  if (!row) return;

  if (kind === 'vet') {
    if (row.status !== 'found') return;
    if (blocked) { await stop(env, settings, st, blockedReason(blocked, notice), now); return; }
    const uid = /^\d{3,30}$/.test(String(r.uid ?? '')) ? String(r.uid) : null;
    const followers = numOrNull(r.followers);
    const videos = numOrNull(r.videos);
    const base = { nickname: str(r.nickname, 80) || row.nickname, followers, videos, vetted_at: now };
    const skip = (reason: string) => setRow(db, handle, now, { ...base, status: 'skipped', reason });
    if (r.data !== true) return skip('Could not read the profile');
    if (Number(r.status_code ?? 0) !== 0) return skip('Profile not available');
    if (r.private === true) return skip('Private account');
    if (r.seller === true || r.organisation === true) return skip('A shop or a brand');
    const misfit = creatorMisfit({ handle, nickname: base.nickname, caption: row.caption, bio: str(r.bio, 500) });
    if (misfit) return skip(misfit);
    if (followers === null || followers < o.min_followers) return skip(`Only ${followers ?? 0} followers`);
    if (followers > o.max_followers) return skip(`Too big with ${followers} followers`);
    if (videos === null || videos < MIN_VIDEOS) return skip(`Fewer than ${MIN_VIDEOS} videos`);
    if (await contacted(db, handle, uid)) return skip('Already talks to us');
    if (r.message_button !== true) {
      st.no_button_streak++;
      await skip('No Message button on the profile');
      if (st.no_button_streak >= NO_BUTTON_STOP) await stop(env, settings, st, NO_MESSAGES_REASON, now);
      return;
    }
    st.no_button_streak = 0;
    try {
      await setRow(db, handle, now, { ...base, uid, status: o.mode === 'ask' ? 'vetted' : 'approved', reason: '' });
    } catch {
      // Unique uid: the same person is already on the list under another handle.
      await skip('Already on the list under another name');
    }
    return;
  }

  if (kind === 'send') {
    if (row.status !== 'sending') return;
    const outcome = String(r.outcome ?? '');
    const why = str(r.reason, 200);
    if (outcome === 'sent' || outcome === 'pending_request') {
      st.fail_streak = 0;
      await setRow(db, handle, now, { status: outcome, reason: outcome === 'pending_request' ? 'Waiting for them to accept the message' : '', sent_text: str(r.text, 2000) || row.sent_text });
      await logEvent(db, { level: 'good', type: 'outreach_sent', channel: 'tiktok', message: `Sent the creator offer to @${handle}` });
    } else if (outcome === 'skipped') {
      // Checked before anything was typed (already a chat, blocked, account gone): not an attempt.
      await setRow(db, handle, now, { status: 'skipped', reason: why || 'TikTok would not let us message them', sent_at: null, sent_text: null });
      // No message box three times running: the page changed or the account cannot message. Stop and say so.
      st.no_button_streak = r.no_box ? st.no_button_streak + 1 : 0;
      if (st.no_button_streak >= NO_BUTTON_STOP) await stop(env, settings, st, 'TikTok showed no message box in three chats in a row', now);
    } else if (outcome === 'not_sent' && blocked) {
      // Stopped by TikTok before anything was typed: it can go later, after the owner resumes.
      await setRow(db, handle, now, { status: 'approved', sent_at: null, sent_text: null });
    } else {
      // failed, or an answer that is not clear: never tried again.
      st.fail_streak++;
      await setRow(db, handle, now, { status: 'failed', reason: why || notice || 'TikTok did not send it. Not tried again' });
      if (st.fail_streak >= FAILS_STOP && !blocked) await stop(env, settings, st, 'Two messages in a row did not go', now);
    }
    if (blocked) await stop(env, settings, st, blockedReason(blocked, notice), now);
  }
}

export type Step =
  | { step: 'wait'; next_ms: number; enabled: boolean; why: string; say?: string }
  | { step: 'search'; term: string }
  | { step: 'vet'; handle: string }
  | { step: 'send'; handle: string; uid: string; nickname: string; text: string };

const wait = (ms: number, why: string, enabled = true): Step => ({ step: 'wait', next_ms: Math.round(Math.min(30 * MIN, Math.max(15_000, ms))), enabled, why });

async function plan(env: Env, o: OutreachSettings, st: OutState, device: string, now: number): Promise<Step> {
  const db = env.DB;
  if (!o.enabled) return wait(3 * MIN, 'off', false);
  if (o.paused) return wait(5 * MIN, 'paused');
  if (st.stopped_reason) return { ...wait(10 * MIN, 'stopped'), say: st.stopped_reason } as Step; // shown on the resting tab
  if (st.step && now - st.step.at < STEP_TTL) return wait(STEP_TTL - (now - st.step.at), 'busy');
  if (st.step) {
    // No answer in time. A send that may have gone is never tried again.
    if (st.step.kind === 'send') {
      st.fail_streak++;
      await run(db, `UPDATE tt_creators SET status = 'failed', reason = 'The laptop did not say if it went. Not tried again', updated_at = ? WHERE handle = ? AND status = 'sending'`, now, st.step.key);
    }
    st.step = null;
  }
  if (now < st.next_step_at) return wait(st.next_step_at - now, 'pace');

  const [counts, sends] = await Promise.all([
    all<{ status: string; n: number }>(db, `SELECT status, COUNT(*) AS n FROM tt_creators WHERE status IN ('found', 'vetted', 'approved') GROUP BY status`),
    all<{ sent_at: number }>(db, `SELECT sent_at FROM tt_creators WHERE sent_at >= ? AND status IN ${ATTEMPTS}`, Math.min(dayStart(now), now - 3_600_000)),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const today = sends.filter((x) => x.sent_at >= dayStart(now)).length;
  const lastHour = sends.filter((x) => x.sent_at > now - 3_600_000).length;
  const perDay = Math.min(MAX_PER_DAY, Math.max(1, Math.round(o.per_day)));
  let sendAt = Infinity; // when a send could go next, for the wait
  // The day's messages are sent: rest until midnight UK. No searching or checking either, so nothing is spent (owner, 2026-12-07).
  if (today >= perDay) return wait(dayStart(now) + DAY - now, 'done_today');

  if (n('approved')) {
    if (lastHour >= HOUR_CAP) sendAt = Math.min(...sends.filter((x) => x.sent_at > now - 3_600_000).map((x) => x.sent_at)) + 3_600_000;
    else if (now < st.next_send_at) sendAt = st.next_send_at;
    else {
      const list = await all<CreatorRow>(db, `SELECT * FROM tt_creators WHERE status = 'approved' ORDER BY COALESCE(vetted_at, created_at), created_at LIMIT 5`);
      for (const row of list) {
        if (await contacted(db, row.handle, row.uid)) { await setRow(db, row.handle, now, { status: 'skipped', reason: 'Already talks to us' }); continue; }
        if (!row.uid) { await setRow(db, row.handle, now, { status: 'skipped', reason: 'No TikTok id for the chat' }); continue; }
        const text = fillTemplate(o.template, row.nickname, row.handle);
        // Claimed in one statement: the same creator can never be handed out twice.
        const claimed = await run(db, `UPDATE tt_creators SET status = 'sending', sent_at = ?, sent_text = ?, updated_at = ? WHERE handle = ? AND status = 'approved'`, now, text, now, row.handle);
        if (!claimed) continue;
        st.next_send_at = now + (Math.max(1, o.gap_minutes) + rand(0, 10)) * MIN;
        st.step = { kind: 'send', key: row.handle, device, at: now };
        return { step: 'send', handle: row.handle, uid: row.uid, nickname: row.nickname, text };
      }
    }
  }
  if (n('vetted') + n('approved') < VETTED_WAITING && n('found')) {
    const row = await one<CreatorRow>(db, `SELECT handle FROM tt_creators WHERE status = 'found' ORDER BY created_at, handle LIMIT 1`);
    if (row) {
      st.step = { kind: 'vet', key: row.handle, device, at: now };
      return { step: 'vet', handle: row.handle };
    }
  }
  const terms = o.terms.map((t) => String(t).trim()).filter(Boolean);
  if (n('found') < FOUND_WAITING && terms.length && now >= st.next_search_at) {
    const term = terms[st.term_i % terms.length]!;
    st.term_i = (st.term_i + 1) % 10_000;
    st.next_search_at = now + SEARCH_GAP;
    st.step = { kind: 'search', key: term, device, at: now };
    return { step: 'search', term };
  }
  const nextSearch = n('found') < FOUND_WAITING && terms.length ? st.next_search_at : Infinity;
  return wait(Math.min(sendAt, nextSearch, now + 10 * MIN) - now, 'nothing');
}

/** POST /api/agent/outreach/next: take the result of the step before, hand out the next one. */
export async function outreachNext(env: Env, device: string, body: { result?: unknown }, realNow: number): Promise<Step> {
  const now = await outreachNow(env, realNow);
  const settings = await getSettings(env.DB);
  // The master switch stops outreach too. And one laptop only: the one that answers the TikTok inbox.
  if (settings.outreach.enabled && (!settings.agent.enabled || await tiktokElsewhere(env.DB, device))) return wait(5 * MIN, settings.agent.enabled ? 'other_laptop' : 'agent_off', false);
  const stored = await getState<Partial<OutState>>(env.DB, 'outreach', {});
  const st: OutState = { ...BLANK, ...stored };
  const before = JSON.stringify(st);
  if (body.result && typeof body.result === 'object') await takeResult(env, settings, st, body.result as StepResult, now);
  const step = await plan(env, settings.outreach, st, device, now);
  if (JSON.stringify(st) !== before) await setState(env.DB, 'outreach', st);
  return step;
}

// ---- owner side ------------------------------------------------------------------------------------

/** The Creator outreach screen: settings, today's numbers, the stop reason and the newest creators. */
export async function outreachOverview(env: Env, realNow: number) {
  const db = env.DB;
  const now = await outreachNow(env, realNow);
  // A creator who wrote back has a TikTok chat with an inbound message (no chat existed when we sent).
  await run(db, `UPDATE tt_creators SET status = 'replied', replied_at = ?, updated_at = ? WHERE status IN ('sent', 'pending_request')
    AND EXISTS (SELECT 1 FROM conversations cv JOIN contacts ct ON ct.id = cv.contact_id
      WHERE cv.channel = 'tiktok' AND cv.last_inbound_at IS NOT NULL AND (ct.external_id = tt_creators.handle OR lower(ct.handle) = tt_creators.handle))`, now, now);
  const day = dayStart(now);
  const [settings, st, today, creators] = await Promise.all([
    getSettings(db),
    getState<Partial<OutState>>(db, 'outreach', {}),
    one<{ found: number; vetted: number; sent: number; replied: number }>(db,
      `SELECT COALESCE(SUM(created_at >= ?1), 0) AS found, COALESCE(SUM(vetted_at >= ?1 AND status NOT IN ('skipped')), 0) AS vetted,
              COALESCE(SUM(sent_at >= ?1 AND status IN ('sent', 'pending_request', 'replied')), 0) AS sent, COALESCE(SUM(replied_at >= ?1), 0) AS replied
         FROM tt_creators WHERE updated_at >= ?1`, day),
    all<CreatorRow>(db, `SELECT handle, nickname, followers, videos, term, video_url, status, reason, created_at, sent_at, updated_at FROM tt_creators ORDER BY updated_at DESC LIMIT 100`),
  ]);
  return {
    settings: settings.outreach,
    stopped_reason: st.stopped_reason || '',
    stopped_at: st.stopped_at || 0,
    today: today ?? { found: 0, vetted: 0, sent: 0, replied: 0 },
    creators,
  };
}

/** Clean an owner's settings change. Throws Error with a plain message. */
export function checkOutreachPatch(body: Record<string, unknown>): Partial<OutreachSettings> {
  const out: Partial<OutreachSettings> = {};
  const int = (k: string, min: number, max: number, label: string) => {
    const v = Number(body[k]);
    if (!Number.isInteger(v) || v < min || v > max) throw new Error(`${label} must be a whole number from ${min} to ${max}`);
    return v;
  };
  if ('enabled' in body) out.enabled = body.enabled === true;
  if ('paused' in body) out.paused = body.paused === true;
  if ('mode' in body) {
    if (body.mode !== 'auto' && body.mode !== 'ask') throw new Error('Mode must be auto or ask');
    out.mode = body.mode;
  }
  if ('per_day' in body) out.per_day = int('per_day', 1, MAX_PER_DAY, 'Messages a day');
  if ('gap_minutes' in body) out.gap_minutes = int('gap_minutes', 10, 240, 'Minutes between messages');
  if ('min_followers' in body) out.min_followers = int('min_followers', 0, 100_000_000, 'Fewest followers');
  if ('max_followers' in body) out.max_followers = int('max_followers', 0, 100_000_000, 'Most followers');
  if ('terms' in body) {
    if (!Array.isArray(body.terms)) throw new Error('Search words must be a list');
    const terms = [...new Set(body.terms.map((t) => String(t ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).filter(Boolean))];
    if (!terms.length || terms.length > 20 || terms.some((t) => t.length > 60)) throw new Error('Give 1 to 20 search words, each under 60 letters');
    out.terms = terms;
  }
  if ('template' in body) {
    const t = String(body.template ?? '').trim();
    if (!t || t.length > 1500) throw new Error('The message must have 1 to 1500 letters');
    out.template = t;
  }
  if (out.min_followers !== undefined && out.max_followers !== undefined && out.min_followers > out.max_followers) throw new Error('Fewest followers must be below most followers');
  return out;
}

/** Resume after a stop: the reason and the counts in a row are cleared. */
export async function resumeOutreach(db: D1Database): Promise<void> {
  const st: OutState = { ...BLANK, ...(await getState<Partial<OutState>>(db, 'outreach', {})) };
  await setState(db, 'outreach', { ...st, stopped_reason: '', stopped_at: 0, alerted: false, fail_streak: 0, no_button_streak: 0 });
}
