// Paxora tab, service worker side: every half hour asks content/paxora.js for the unfinished checkouts on
// the owner's Paxora dashboard and hands them to the server, which sends the owner's reminder at night
// (src/recovery). One simple loop like the comments tab, not a lane of the lane engine. It only reads.
import * as api from './api.js';
import * as store from './store.js';

const ALARM = 'acx-paxora';
const MATCH = 'https://app.paxora.io/*';
const KEY = 'paxora'; // session storage: { next_at }
let running = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function withTimeout(promise, ms) {
  let timer;
  return Promise.race([promise, new Promise((r) => { timer = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(timer));
}

/** The Paxora tab: a pinned one first, else the one sw.js opened (it may sit on a sign in page). */
async function findTab() {
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: MATCH }); } catch { tabs = []; }
  if (tabs.length) return tabs.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.id - b.id)[0];
  const opened = await store.sessionGet('opened_tabs', {}).catch(() => ({}));
  if (opened.paxora) { try { return await chrome.tabs.get(opened.paxora); } catch { /* closed */ } }
  return null;
}

async function tick(force = false) {
  if (running) return;
  running = true;
  try {
    const { auth, paused } = await store.get(['auth', 'paused']);
    if (!auth?.token || paused) return;
    const st = await store.sessionGet(KEY, {});
    if (!force && Date.now() < (st.next_at || 0)) return;
    // First what the server wants: reminders may be off, and it names the shop so another shop's list is never read.
    const hello = await api.call('/api/agent/paxora', { state: 'hello' });
    let res = hello;
    if (hello?.enabled) {
      const tab = await findTab();
      let read = tab ? null : { state: 'no_tab', detail: 'The Paxora tab is not open' };
      // A sign in page on another address has no reader and must not be reloaded under the owner's hands.
      const there = tab && /^https:\/\/app\.paxora\.io\//.test(tab.url || '');
      if (tab && !there) read = { state: 'logged_out', detail: 'The Paxora tab is on another page' };
      // The page may have to open the list or load it fresh first: it says "navigating" and is asked again.
      let helped = false;
      for (let i = 0; there && i < 5; i++) {
        let r = null;
        let missing = false;
        try { r = await withTimeout(chrome.tabs.sendMessage(tab.id, { acx: true, paxora: 'read', shop: hello.shop }), 60_000); } catch { missing = true; }
        if (r && r.state !== 'navigating') { read = r; break; }
        // A tab that was open before the extension was updated has no reader in it: put it in, and load the page again if that fails.
        if (missing && !helped) {
          helped = true;
          try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/paxora.js'] }); } catch { try { await chrome.tabs.reload(tab.id); } catch { /* tab closed */ } }
        } else if (missing && i === 2) { try { await chrome.tabs.reload(tab.id); } catch { /* tab closed */ } }
        await sleep(r ? 6000 : 4000);
      }
      read ||= { state: 'loading', detail: 'The Paxora page is not answering yet' };
      res = await api.call('/api/agent/paxora', { state: read.state, detail: read.detail || '', people: read.people || [], shape: read.shape || null, other_shop: read.other_shop || 0 }, 60_000);
    }
    await store.sessionSet(KEY, { next_at: Date.now() + Math.min(Math.max(Number(res?.next_ms) || 30 * 60_000, 60_000), 60 * 60_000) });
  } catch (err) {
    await store.sessionSet(KEY, { next_at: Date.now() + 5 * 60_000 }).catch(() => {});
    console.warn('[acx] paxora', err?.message || err);
  } finally {
    running = false;
  }
}

export function init() {
  chrome.alarms.create(ALARM, { periodInMinutes: 1 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) tick(); });
}

/** 'ready' from content/paxora.js when its page loads, 'tick' from a test. */
export function onMessage(msg, _sender, respond) {
  if (msg.op === 'tick') tick(true);
  respond({ ok: true });
  return false;
}
