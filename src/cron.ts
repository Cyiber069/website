// Runs every minute (see wrangler.jsonc). Each task is independent: one failing never blocks the rest.
import type { Env } from './types';
import { stmt } from './lib/db';
import { MEDIA_KEEP_DAYS } from './lib/media';
import { VISION_FILES_KEEP_MS, tidyVisionFiles } from './vision';
import { getSettings, getState, setState } from './lib/settings';
import { DAY, MIN } from './lib/time';
import { SLOW_CRON_EVERY_MIN, budget } from './lib/budget';
import { watchHealth, watchUsageOnly } from './pipeline/monitor';
import { sweepConversations } from './pipeline/inbound';
import { sweepAnswered, sweepOutbox } from './pipeline/outbox';
import { syncStore } from './kb';
import { waitingTick } from './pipeline/waiting';
import { recoveryTick } from './recovery';
import { salesTick } from './sales';
import { popupTick } from './sales/popup';
import { refreshRates } from './brain/currency';
import { harvestGaps } from './kb/harvest';

async function safely(name: string, fn: () => Promise<unknown>): Promise<void> {
  try { await fn(); } catch (err) { console.error(`cron task ${name} failed`, err); }
}

async function cleanup(env: Env): Promise<void> {
  const db = env.DB;
  const now = Date.now();
  const last = await getState<number>(db, 'cleanup_at', 0);
  if (now - last < DAY) return;
  // One batch, with the day marked last: if it fails nothing is marked and the next minute tries again.
  await db.batch([
    stmt(db, 'DELETE FROM events WHERE ts < ?', now - 45 * DAY),
    stmt(db, 'DELETE FROM diagnostics WHERE ts < ?', now - 14 * DAY),
    // Customer photos are only needed while the chat is live.
    stmt(db, 'DELETE FROM media WHERE created_at < ?', now - MEDIA_KEEP_DAYS * DAY),
    // Where Google held a video (it deletes its copy after 48 hours). The day's count is the video cap.
    stmt(db, 'DELETE FROM vision_files WHERE created_at < ?', now - VISION_FILES_KEEP_MS),
    stmt(db, 'DELETE FROM llm_usage WHERE ts < ?', now - 90 * DAY),
    // Chats the owner asked ACX Details to read: only needed for the talk that day.
    stmt(db, `DELETE FROM settings WHERE key LIKE 'state:ask_read:%' AND updated_at < ?`, now - DAY),
    stmt(db, `DELETE FROM settings WHERE key LIKE 'state:ask_list:%' AND updated_at < ?`, now - 3 * DAY),
    stmt(db, 'DELETE FROM sessions WHERE expires_at < ?', now),
    stmt(db, 'DELETE FROM pairing_codes WHERE expires_at < ?', now),
    stmt(db, `DELETE FROM outbox WHERE status IN ('sent', 'failed', 'cancelled', 'expired') AND created_at < ?`, now - 60 * DAY),
    stmt(db, `INSERT INTO settings (key, value, updated_at) VALUES ('state:cleanup_at', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`, JSON.stringify(now), now),
  ]);
}

/** Refresh product and policy knowledge from the public store once a day. */
async function dailyStoreSync(env: Env): Promise<boolean> {
  const settings = await getSettings(env.DB);
  if (!settings.store.sync_public || env.ACX_TEST_MODE === '1') return false;
  const now = Date.now();
  if (now - (await getState<number>(env.DB, 'store_sync_at', 0)) < DAY) return false;
  await setState(env.DB, 'store_sync_at', now);
  await syncStore(env);
  return true;
}

/**
 * The daily database budget (src/lib/budget.ts) decides what runs. Normal: everything. High (70%):
 * customer replies, sends and the checkout reminders every minute, the rest of the background work
 * every 5th minute. Critical (90%): customer replies, sends and the health check (every 5th minute);
 * no checkout reminders, sales follow ups, store sync, video tidy or cleanup.
 */
import { shippedTick } from './shopify/shipped';
export async function runCron(env: Env, opts: { now?: number } = {}): Promise<void> {
  const now = opts.now ?? Date.now();
  const { level } = await budget(env.DB, now).catch(() => ({ level: 'normal' as const }));
  const fifth = Math.floor(now / MIN) % SLOW_CRON_EVERY_MIN === 0;
  const background = level === 'normal' || (level === 'high' && fifth);
  // The health check is the owner's only warning that replies stopped (laptop offline, a channel down,
  // customers waiting, the AI failing), so it keeps running at every level. A quiet run reads a few rows.
  const health = level === 'normal' || fifth;
  await safely('outbox', () => sweepOutbox(env.DB));
  // One cron run may make 50 D1 queries and fetches on the free plan. A brain call for a chat takes
  // about 20, so the sweeper answers one chat a minute, and none in the minute a daily job runs.
  let busy = false;
  if (level !== 'critical') await safely('recovery', async () => { busy = await recoveryTick(env); });
  // Numbers from the website popup: the one check up each evening. The owner sends the first message by hand.
  if (!busy && level !== 'critical') await safely('popup-leads', async () => { busy = await popupTick(env, now); });
  if (!busy && background) await safely('store-sync', async () => { busy = await dailyStoreSync(env); });
  if (!busy) await safely('conversations', async () => { busy = (await sweepConversations(env, 1)) > 0; });
  // Urgent items whose customer the owner already answered by hand, if one was missed when the answer was read.
  if (!busy && Math.floor(now / MIN) % 30 === 0) await safely('answered', async () => { busy = (await sweepAnswered(env.DB)) > 0; });
  // One follow up for warm leads, and the daily cleanup. Skipped in a minute the sweeper answered a
  // chat (that alone can be about 40 queries) or a recovery run or store sync started.
  // New tracking numbers in Shopify: tell the customer before they ask (every 30 minutes, one Shopify call).
  if (!busy && background) await safely('shipped', async () => { busy = await shippedTick(env, now); });
  if (!busy && background) await safely('sales', () => salesTick(env));
  // Customer videos Google still holds that nothing described: deleted a few at a time (a few fetches).
  if (!busy && background) await safely('vision-files', () => tidyVisionFiles(env));
  if (health) await safely('health', () => watchHealth(env));
  // The owner hears once that the agent is slowing down, even in the minutes the health check waits.
  else await safely('usage', () => watchUsageOnly(env));
  if (!busy && background) await safely('cleanup', () => cleanup(env));
  // Once a day: questions the agent could not answer go on the Teach me list (one indexed read).
  if (!busy && background) await safely('teach-me', () => harvestGaps(env, now));
  // Today's exchange rates from pounds, once a day (one fetch, one write).
  if (!busy && background) await safely('fx-rates', () => refreshRates(env, now));
  // The line on an Urgent card that says what the customer is waiting for, one card a minute.
  if (!busy && background) await safely('urgent-line', () => waitingTick(env, now));
}
