// The weekly report: what the agent did in a London week (Monday to Sunday), what went to Urgent and
// why, what it earned, and what to fix next. Counted from the live tables when asked. A finished week is
// kept in settings state so looking back costs one read.
import { all, one } from '../lib/db';
import { bad, json, type Router } from '../lib/http';
import { getState, setState } from '../lib/settings';
import { DAY, londonDateTimeToTs, londonTime } from '../lib/time';

const WEEKS_BACK = 26;
const n = (v: unknown): number => Number(v) || 0;

/** The Monday (YYYY-MM-DD, London) of the week `ts` is in. */
export function weekOf(ts: number): string {
  const date = londonTime(ts).date;
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Monday = 0
  return new Date(Date.UTC(y, m - 1, d - dow)).toISOString().slice(0, 10);
}
const addDays = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export interface WeekNumbers {
  week: string; from: number; to: number; done: boolean;
  chats: number; messages_in: number; replies: number; alone_pct: number | null; avg_reply_seconds: number | null;
  urgent: number; urgent_by: { category: string; n: number }[]; top_questions: string[];
  channels: { channel: string; n: number }[]; busiest_day: string | null;
  orders: number; revenue: number; codes: number; reminders: number; recovered: number; learned: number;
}

async function numbers(db: D1Database, week: string, now: number): Promise<WeekNumbers> {
  const from = londonDateTimeToTs(week, 0);
  const to = londonDateTimeToTs(addDays(week, 7), 0);
  const [msgs, sent, urg, cats, qs, chans, days, sales, codes, rec, learned] = await Promise.all([
    one<{ n: number; chats: number }>(db, `SELECT COUNT(*) AS n, COUNT(DISTINCT conversation_id) AS chats FROM messages WHERE created_at >= ? AND created_at < ? AND direction = 'in' AND status = 'received'`, from, to),
    one<{ n: number; auto: number; secs: number | null }>(db, `SELECT COUNT(*) AS n, SUM(source IN ('auto', 'discount')) AS auto, AVG(CASE WHEN reply_to_ts IS NOT NULL AND source = 'auto' THEN (sent_at - reply_to_ts) / 1000.0 END) AS secs
      FROM outbox WHERE status = 'sent' AND sent_at >= ? AND sent_at < ? AND source IN ('auto', 'discount', 'urgent', 'review', 'holding')`, from, to),
    one<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM urgent WHERE created_at >= ? AND created_at < ?', from, to),
    all<{ category: string; n: number }>(db, 'SELECT category, COUNT(*) AS n FROM urgent WHERE created_at >= ? AND created_at < ? GROUP BY category ORDER BY n DESC LIMIT 5', from, to),
    all<{ question: string }>(db, 'SELECT question FROM urgent WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC LIMIT 6', from, to),
    all<{ channel: string; n: number }>(db, `SELECT c.channel AS channel, COUNT(*) AS n FROM messages m JOIN conversations c ON c.id = m.conversation_id
      WHERE m.created_at >= ? AND m.created_at < ? AND m.direction = 'in' AND m.status = 'received' GROUP BY c.channel ORDER BY n DESC`, from, to),
    all<{ d: number; n: number }>(db, `SELECT CAST((created_at - ?) / ${DAY} AS INTEGER) AS d, COUNT(*) AS n FROM messages WHERE created_at >= ? AND created_at < ? AND direction = 'in' AND status = 'received' GROUP BY d ORDER BY n DESC LIMIT 1`, from, from, to),
    one<{ n: number; total: number | null }>(db, 'SELECT COUNT(*) AS n, SUM(total) AS total FROM sales_conversions WHERE ordered_at >= ? AND ordered_at < ? AND from_chat = 1', from, to),
    one<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM discount_codes WHERE created_at >= ? AND created_at < ?', from, to),
    one<{ sent: number; back: number }>(db, `SELECT SUM(messaged_at >= ?1 AND messaged_at < ?2) AS sent, SUM(status = 'recovered' AND messaged_at IS NOT NULL AND completed_at >= ?1 AND completed_at < ?2) AS back FROM checkouts WHERE updated_at >= ?1`, from, to),
    one<{ n: number }>(db, `SELECT COUNT(*) AS n FROM kb_docs WHERE source = 'learned' AND created_at >= ? AND created_at < ?`, from, to),
  ]);
  const replies = n(sent?.n);
  const urgent = n(urg?.n);
  const answered = n(sent?.auto) + urgent;
  const day = days[0] ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][Math.min(6, Math.max(0, n(days[0].d)))]! : null;
  return {
    week, from, to, done: now >= to,
    chats: n(msgs?.chats), messages_in: n(msgs?.n), replies, alone_pct: answered ? Math.round((n(sent?.auto) / answered) * 100) : null,
    avg_reply_seconds: sent?.secs == null ? null : Math.round(sent.secs),
    urgent, urgent_by: cats.map((c) => ({ category: c.category || 'other', n: n(c.n) })), top_questions: qs.map((q) => String(q.question ?? '').slice(0, 200)).filter(Boolean),
    channels: chans.map((c) => ({ channel: c.channel, n: n(c.n) })), busiest_day: day,
    orders: n(sales?.n), revenue: Math.round(n(sales?.total)), codes: n(codes?.n), reminders: n(rec?.sent), recovered: n(rec?.back), learned: n(learned?.n),
  };
}

/** The week's numbers. A finished week is counted once and kept. */
export async function weekReport(db: D1Database, week: string, now: number): Promise<WeekNumbers> {
  const kept = await getState<WeekNumbers | null>(db, `weekly:${week}`, null);
  if (kept) return kept;
  const r = await numbers(db, week, now);
  if (r.done) await setState(db, `weekly:${week}`, r);
  return r;
}

export function register(r: Router): void {
  // ?week=YYYY-MM-DD (a Monday). Default: this week so far, with last week to compare against.
  r.get('/api/reports/weekly', 'owner', async (c) => {
    const thisWeek = weekOf(c.now);
    const asked = c.url.searchParams.get('week') || thisWeek;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asked) || weekOf(londonDateTimeToTs(asked, 12)) !== asked || asked > thisWeek) throw bad('invalid_field', 'week must be a Monday that has started', { field: 'week' });
    const first = await one<{ t: number | null }>(c.db, 'SELECT MIN(created_at) AS t FROM messages');
    const firstWeek = first?.t ? weekOf(first.t) : thisWeek;
    const weeks: string[] = [];
    for (let w = thisWeek; w >= firstWeek && weeks.length < WEEKS_BACK; w = addDays(w, -7)) weeks.push(w);
    const report = await weekReport(c.db, asked, c.now);
    const before = addDays(asked, -7) >= firstWeek ? await weekReport(c.db, addDays(asked, -7), c.now) : null;
    return json({ report, before, weeks, this_week: thisWeek });
  });
}
