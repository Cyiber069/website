// The creator outreach tab (service worker side). Not a lane of the lane engine in sw.js: one pinned
// tab, driven by the server one step at a time (POST /api/agent/outreach/next, src/tiktok/outreach.ts).
//
//   tick: ask the server for the next step, with the result of the one before
//   search | vet | send: open that step's page in the outreach tab with a full page load
//   content/tiktok-outreach.js on that page asks for its step ('step'), does it once, reports ('done')
//   wait: ask again after next_ms (a minute alarm checks)
//
// A step is handed to the page again after a reload (up to 3 times) until it starts typing: TikTok often reloads
// its messages page once. After typing began it is never handed again. A page that does not report within STEP_MS is reported as failed,
// so a send whose result is unclear is never tried again. The inbox lane never uses this tab (sw.js
// findTab skips tabId()) and content/tiktok.js stays passive in it ('whoami').
import * as api from './api.js';
import * as store from './store.js';

const ALARM = 'acx-outreach';
const KEY = 'outreach_lane';
const TAB_KEY = 'outreach_tab';
const STEP_MS = 4 * 60_000;
const PARKED = chrome.runtime.getURL('outreach-rest.html'); // says what the tab is: a blank page looked broken
const URLS = {
  search: 'https://www.tiktok.com/search/video?q={q}',
  profile: 'https://www.tiktok.com/@{handle}?lang=en',
  chat: 'https://www.tiktok.com/messages?lang=en&u={uid}',
  // A business account is moved from /messages to Business Suite, where the page cannot be worked. This form stays on /messages.
  chat_business: 'https://www.tiktok.com/messages?allow_label=true&lang=en&scene=business&u={uid}',
};

let tabCache = null;
/** The outreach tab's id, or null. */
export async function tabId() {
  if (tabCache == null) tabCache = Number(await store.sessionGet(TAB_KEY, 0).catch(() => 0)) || 0;
  return tabCache || null;
}
async function setTab(id) {
  tabCache = id || 0;
  await store.sessionSet(TAB_KEY, tabCache).catch(() => {});
}

// { step, at, handed, result, next_at } in session storage: survives the service worker stopping.
const load = async () => ({ step: null, at: 0, handed: false, result: null, next_at: 0, ...(await store.sessionGet(KEY, {}).catch(() => ({}))) });
const save = (s) => store.sessionSet(KEY, s).catch(() => {});

async function urlFor(step) {
  const sel = await store.get('selectors').catch(() => null);
  const urls = { ...URLS, ...(sel?.pack?.tiktok?.outreach?.urls || {}) };
  const fill = (t, k, v) => String(t).replace(`{${k}}`, encodeURIComponent(v));
  if (step.step === 'search') return fill(urls.search, 'q', step.term);
  if (step.step === 'vet') return fill(urls.profile, 'handle', step.handle);
  const biz = (await chrome.storage.local.get('outreach_business').catch(() => ({}))).outreach_business;
  return fill(biz ? urls.chat_business : urls.chat, 'uid', step.uid);
}

/** The page a step must be on: a page elsewhere (an old page, a redirect) never gets it, a sign in page does (to say so). */
function rightPage(step, url) {
  let p = '';
  try { p = new URL(url).pathname.toLowerCase(); } catch { return false; }
  if (/^\/login/.test(p)) return true;
  if (step.step === 'search') return p.startsWith('/search');
  if (step.step === 'vet') return p.startsWith(`/@${String(step.handle).toLowerCase()}`);
  return p.startsWith('/messages');
}

/** The outreach tab, made if it is not there. It stays open the whole time outreach is on, so the owner can see it. */
async function ensureTab() {
  const id = await tabId();
  let tab = null;
  if (id) { try { tab = await chrome.tabs.get(id); } catch { tab = null; } }
  // After Chrome restarts the id is gone but the parked tab is back: use it again, do not pile up tabs.
  if (!tab) {
    tab = (await chrome.tabs.query({ pinned: true }).catch(() => [])).find((t) => t.url === PARKED || t.url === 'about:blank') || null; // about:blank: the resting page before 0.7.1
    if (tab) await setTab(tab.id);
  }
  if (!tab) {
    // Remember the id before the page loads, so content/tiktok.js there already knows it is not the inbox.
    tab = await chrome.tabs.create({ url: PARKED, active: false, pinned: true });
    await setTab(tab.id);
    try { await chrome.tabs.update(tab.id, { autoDiscardable: false }); } catch { /* closed */ }
  }
  return tab;
}

async function openTab(url) {
  const tab = await ensureTab();
  await chrome.tabs.update(tab.id, { url });
}

/** Between steps the tab rests on the extension's own page: nothing of TikTok stays open in it, and a restart finds it again. */
async function park() {
  const tab = await ensureTab();
  if (tab.url !== PARKED) { try { await chrome.tabs.update(tab.id, { url: PARKED }); } catch { /* closed */ } }
}

async function closeTab() {
  const id = await tabId();
  if (!id) return;
  await setTab(0);
  try { await chrome.tabs.remove(id); } catch { /* already closed */ }
}

let running = false;
/** Ask the server for the next step when it is time (`force`: now). */
export async function tick(force = false) {
  if (running) return;
  running = true;
  try {
    const st = await store.get(['auth', 'paused']);
    if (!st.auth?.token || st.paused) return;
    const s = await load();
    const now = Date.now();
    if (s.step) {
      if (now - s.at < STEP_MS) return;
      // The page never reported: failed, and a send is not tried again.
      s.result = { step: s.step.step, handle: s.step.handle, term: s.step.term, outcome: 'failed', reason: 'The page did not answer' };
      s.step = null;
      await save(s);
    }
    // Closed by hand or by a Chrome restart: back within a minute while outreach is on.
    if (s.on && !s.step) await ensureTab();
    if (!force && now < s.next_at) return;
    let res;
    try {
      res = await api.call('/api/agent/outreach/next', s.result ? { result: s.result } : {});
    } catch (err) {
      s.next_at = now + (err?.status === 404 ? 30 : 1) * 60_000; // 404: a server without outreach
      await save(s);
      return;
    }
    s.result = null;
    if (!res || !['search', 'vet', 'send'].includes(res.step)) {
      s.next_at = now + Math.max(15_000, Number(res?.next_ms) || 60_000);
      await save(s);
      s.on = res?.enabled !== false;
      s.why = String(res?.why || ''); s.say = String(res?.say || '').slice(0, 300); // the resting tab says why it rests
      await save(s);
      if (!s.on) await closeTab();
      else await park();
      return;
    }
    Object.assign(s, { step: res, at: now, handed: 0, typed: false, biz: false, next_at: 0, on: true });
    await save(s);
    await openTab(await urlFor(res));
  } catch (err) {
    console.warn('[acx] outreach tick failed', err?.message || err);
  } finally {
    running = false;
  }
}

async function handle(msg, sender) {
  const own = await tabId();
  const mine = Boolean(own && sender?.tab?.id === own && (sender.frameId ?? 0) === 0);
  const fromExtension = !sender?.tab || String(sender?.url || '').startsWith(chrome.runtime.getURL(''));
  switch (msg.op) {
    case 'whoami':
      return { outreach: mine };
    case 'step': {
      if (!mine) return { step: null };
      const s = await load();
      // TikTok moved the chat to Business Suite (a business account): open the business form of the chat instead,
      // and remember it. If TikTok still moves it, stop and say so: nothing was typed.
      if (s.step?.step === 'send' && /^\/business-suite\//i.test(new URL(sender.url || sender.tab.url).pathname)) {
        if (!s.biz) {
          s.biz = true; s.at = Date.now();
          await save(s);
          await chrome.storage.local.set({ outreach_business: true });
          await chrome.tabs.update(own, { url: await urlFor(s.step) });
        } else {
          s.result = { step: 'send', handle: s.step.handle, outcome: 'not_sent', blocked: 'warning', notice: 'TikTok keeps opening Business Suite instead of the chat' };
          s.step = null;
          await save(s);
          tick(true);
        }
        return { step: null };
      }
      if (!s.step || s.typed || (Number(s.handed) || 0) >= 3 || !rightPage(s.step, sender.url || sender.tab.url)) return { step: null };
      s.handed = (Number(s.handed) || 0) + 1; // a reload before anything was typed may start again, a reload after never
      await save(s);
      return { step: s.step };
    }
    // The page is about to type the message: from here a reload never runs the step again.
    case 'typing': {
      if (!mine) return { ok: false };
      const s = await load();
      if (!s.step) return { ok: false };
      s.typed = true;
      await save(s);
      return { ok: true };
    }
    case 'done': {
      if (!mine) return { ok: false };
      const s = await load();
      if (!s.step || !s.handed) return { ok: false };
      const r = msg.result && typeof msg.result === 'object' ? msg.result : {};
      s.result = { ...r, step: s.step.step, handle: s.step.handle, term: s.step.term };
      s.step = null;
      await save(s);
      tick(true);
      return { ok: true };
    }
    // The popup or a test: run now, and what it is doing.
    case 'tick':
      if (!fromExtension) return { ok: false };
      await tick(true);
      return { ok: true, tab: await tabId(), ...(await load()) };
    default:
      return { ok: false };
  }
}

/** chrome.runtime.onMessage for type 'outreach' (wired in sw.js). */
export function onMessage(msg, sender, respond) {
  handle(msg, sender).then(respond, () => respond(null));
  return true;
}

export function init() {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) tick(); });
  chrome.tabs.onRemoved.addListener((id) => { if (id === tabCache) setTab(0); });
}
