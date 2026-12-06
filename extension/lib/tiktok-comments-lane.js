// TikTok comments tab, service worker side. Not a lane of the lane engine in sw.js: one simple loop.
//
// While the owner has it on (the server says so in every report answer), it keeps one pinned tab on
// TikTok Studio's comments page and, every 60 to 90 s, asks content/tiktok-comments.js to read the
// comments on screen, reports them to the server, and posts the one reply the server may hand back.
// While it is off it only asks the server every few minutes whether it was switched on.
//
// Safety: one reply at a time, never posted twice. A post whose result is unclear is reported as
// unclear and never tried again. A login wall, puzzle or TikTok warning stops posting (the server
// rests the tab 24 hours after a warning).
import * as api from './api.js';
import * as store from './store.js';

const ALARM = 'acx-comments';
const MATCH = 'https://www.tiktok.com/tiktokstudio/comment*';
const HOME = 'https://www.tiktok.com/tiktokstudio/comment?lang=en';
const KEY = 'comments'; // session storage: { enabled, next_at, tab, opened }

let running = false;

/** The comments tab's id, or null. Logged out it sits on /login, a page the inbox lane also knows: sw.js findTab skips it. */
export const tabId = async () => Number((await store.sessionGet(KEY, {}).catch(() => ({}))).tab) || null;

const parseUrl = (u) => { try { return new URL(u || ''); } catch { return null; } };

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([promise, new Promise((r) => { timer = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(timer));
}

/** Ask the comments page something. null when it does not answer (not loaded, closed, too slow). */
async function ask(tabId, msg, ms) {
  try { return await withTimeout(chrome.tabs.sendMessage(tabId, { acx: true, ...msg }), ms); } catch { return null; }
}

/** Our tab: the one used before, else a pinned comments tab, else any comments tab, else a new pinned one (when the popup's "open tabs" is on). */
async function ensureTab(st) {
  if (st.tab) {
    try { const t = await chrome.tabs.get(st.tab); if (t) return t; } catch { /* closed */ }
  }
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: MATCH }); } catch { tabs = []; }
  let tab = tabs.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.id - b.id)[0] || null;
  let opened = false;
  if (!tab) {
    if (!(await store.get('auto_open_tabs'))) return null;
    const sel = await store.get('selectors').catch(() => null);
    tab = await chrome.tabs.create({ url: String(sel?.pack?.tiktok?.comments?.url || HOME), pinned: true, active: false });
    opened = true;
  }
  st.tab = tab.id;
  st.opened = opened || (st.opened && st.tab === tab.id);
  return tab;
}

/** One pass: read, report, post at most one reply, report its result. */
async function pass(st) {
  const tab = await ensureTab(st);
  const u = parseUrl(tab?.url || tab?.pendingUrl);
  let read = null;
  if (!tab) read = { state: 'no_tab', detail: 'The TikTok Studio comments page is not open' };
  else if (u && /^\/login/.test(u.pathname)) read = { state: 'logged_out', detail: 'TikTok asks to log in' };
  else if (u && !u.pathname.startsWith('/tiktokstudio/comment')) read = { state: 'away', detail: 'The tab is not on the comments page' };
  else read = (await ask(tab.id, { comments: 'read' }, 60_000)) || { state: 'loading', detail: 'The comments page is not answering yet' };
  st.last = read.state;
  const res = await api.call('/api/agent/comments/report', { state: read.state, detail: read.detail || '', comments: read.comments || [] });
  if (res?.job && tab && read.state === 'ready') {
    // Any answer missing here means the reply may or may not be on TikTok: unclear, never sent again.
    const out = (await ask(tab.id, { comments: 'post', job: res.job }, 90_000)) || { status: 'unclear', detail: 'the page did not answer' };
    await api.call('/api/agent/comments/result', { comment_id: res.job.comment_id, status: out.status || 'unclear', detail: out.detail || '', stop: out.stop === true });
  }
  return res;
}

async function tick(force = false) {
  if (running) return;
  running = true;
  let st = {};
  try {
    const { auth, paused } = await store.get(['auth', 'paused']);
    if (!auth?.token || paused) return;
    st = await store.sessionGet(KEY, {});
    if (!force && Date.now() < (st.next_at || 0)) return;
    let res;
    if (!st.enabled) {
      // Off: only ask whether the owner switched it on.
      res = await api.call('/api/agent/comments/report', { state: 'off', comments: [] });
      if (res?.enabled) res = await pass(st);
    } else {
      res = await pass(st);
    }
    if (!res?.enabled && st.tab && st.opened) {
      // Switched off: close the tab this module opened. A tab the owner opened is left alone.
      try { await chrome.tabs.remove(st.tab); } catch { /* already closed */ }
      st.tab = null; st.opened = false;
    }
    st.enabled = Boolean(res?.enabled);
    st.next_at = Date.now() + Math.min(Math.max(Number(res?.next_ms) || 60_000, 30_000), 15 * 60_000);
    await store.sessionSet(KEY, st);
  } catch (err) {
    // The server is unreachable: try again in a minute.
    await store.sessionSet(KEY, { ...st, next_at: Date.now() + 60_000 }).catch(() => {});
    console.warn('[acx] comments', err?.message || err);
  } finally {
    running = false;
  }
}

export function init() {
  chrome.alarms.create(ALARM, { periodInMinutes: 0.5 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) tick(); });
}

/** Messages from content/tiktok-comments.js (sw.js case 'comments'), and 'tick' from the popup or a test. */
export function onMessage(msg, sender, respond) {
  if (msg.op === 'tick') tick(true);
  // Our tab's page just loaded and the last pass found it not ready: look now, not at the next alarm.
  if (msg.op === 'ready') {
    store.sessionGet(KEY, {}).then((st) => { if (st.enabled && sender.tab?.id === st.tab && st.last !== 'ready') tick(true); }).catch(() => {});
  }
  respond({ ok: true });
  return false;
}
