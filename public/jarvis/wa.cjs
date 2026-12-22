// WhatsApp Business for Jarvis: WhatsApp Web in a hidden window with a sign in of its own, so the owner's normal WhatsApp, screen and
// mouse stay out of it. The owner scans the code once. What the page says is only data, and nothing here writes a log.
const { existsSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

// First match wins. The full list and its story: extension/selectors/whatsapp.json (that folder is not on the laptop).
const SEL = {
  in: ['[data-testid="chat-list"]', '#pane-side [role="grid"]', '#pane-side'],
  code: ['[data-testid="link-device-qr-code"] canvas', 'canvas[aria-label="Scan this QR code to link a device!"]', '[data-testid^="link_device_"]'],
  modal: ['div[role="dialog"][aria-modal="true"]', 'div[data-animate-modal-popup="true"]'],
  close: ['[aria-label="Close"]', '[aria-label="Cerrar"]', '[data-icon="x"]'],
  pane: ['#pane-side'],
  grid: ['#pane-side [role="grid"]', '[data-testid="chat-list"]', '#pane-side [role="list"]'],
  row: ['div[role="row"]', '[data-testid^="list-item-"]', 'div[role="listitem"]'],
  title: ['[data-testid="cell-frame-title"] [title]', 'span[title]'],
  time: ['[data-testid="cell-frame-primary-detail"]'],
  last: ['[data-testid="cell-frame-secondary"]', '[data-testid="last-msg-status"]'],
  unread: ['[data-testid="icon-unread-count"]', '[data-testid="icon-unread"]', '[aria-label*="unread" i]', '[aria-label*="no leído" i]'],
  search: ['#side input[type="text"][role="textbox"]', '#side [data-testid="chat-list-search-container"] input', '#side div[contenteditable="true"][data-tab="3"]', '#side input[data-tab="3"]', '#side input[role="textbox"]'],
  tabs: ['#side button[role="tab"]'],
  all: ['#all-filter', '#side button[role="tab"]:first-of-type'],
  new: ['#unread-filter'],
  head: ['#main header [data-testid="conversation-info-header-chat-title"]', '#main header [data-testid="chat-title"]', '#main header span[dir="auto"]', '#main header span[title]'],
  panel: ['#main [data-testid="conversation-panel-messages"]', '#main [data-testid="conversation-panel-body"]', '#main [role="application"]', '#main'],
  msg: ['div[data-testid^="conv-msg-"]', '.focusable-list-item', 'div[role="row"]'],
  out: ['[data-testid="tail-out"]', '[data-icon="tail-out"]'],
  into: ['[data-testid="tail-in"]', '[data-icon="tail-in"]'],
  you: ['[aria-label="You:"]', '[aria-label="Tú:"]'],
  pre: ['[data-pre-plain-text]'],
  meta: ['[data-testid="msg-meta"]'],
  text: ['[data-testid="selectable-text"]', 'span.selectable-text.copyable-text > span', 'span.selectable-text.copyable-text:not([title])', '.copyable-text[data-pre-plain-text] span[dir="ltr"], .copyable-text[data-pre-plain-text] span[dir="rtl"]', '[data-testid~="selectable-text"]'],
  caption: ['[data-testid~="image-caption"]', '[data-testid~="video-caption"]', '[data-testid~="document-caption"]', '[data-testid="caption"]'],
  more: ['[data-testid="caption-read-more-button"]'],
  box: ['#main footer div[contenteditable="true"][role="textbox"]', '#main footer div[data-lexical-editor="true"]', '#main footer div[contenteditable="true"][data-tab="10"]', '#main .lexical-rich-text-input div[contenteditable="true"]', '#main footer div[contenteditable="true"]'],
  send: ['#main footer button[aria-label="Send"]', '#main footer [role="button"][aria-label="Send"]', '#main footer [aria-label*="Enviar"]', '#main footer [data-icon="wds-ic-send-filled"]', '#main footer [data-icon="send"]', '#main footer [data-testid="compose-btn-send"]', '#main footer [data-testid="send"]'],
  // The kind of a message, in the order to look.
  sticker: ['[data-testid="sticker-container"]', '[data-testid="sticker"]'],
  'voice note': ['[data-testid="ptt-status"]', '[data-icon="ptt-status"]', 'button[aria-label*="voice" i]', 'button[aria-label*="voz" i]', '[role="slider"][aria-valuetext]'],
  file: ['[data-testid="document-thumb"]', 'span[data-icon*="document"]', '[data-testid*="document"]'],
  video: ['video', '[data-testid*="video"]'],
  photo: ['[aria-label="Open picture"]', '[aria-label="Abrir imagen"]', 'img[src^="blob:"]', '[data-testid*="image"]', '[data-testid="media-album"]'],
  audio: ['audio', '[data-testid*="audio"]', 'span[data-icon="audio-download"]'],
  location: ['[data-testid*="location"]'],
  contact: ['[data-testid*="contact"]'],
  poll: ['[data-testid*="poll"]'],
};

/** Runs inside the page, in a world of its own. One call looks once, so what it returns belongs together. */
function inPage(S, op, a) {
  const all = (k, root = document) => { for (const s of S[k]) { const hit = [...root.querySelectorAll(s)]; if (hit.length) return hit; } return []; };
  const one = (k, root) => all(k, root)[0] ?? null;
  const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  // Text as a person reads it: WhatsApp draws emoji as pictures, and paragraphs are lines.
  const read = (el) => {
    let out = '';
    const walk = (n) => {
      if (n.nodeType === 3) out += n.nodeValue; else if (n.nodeType !== 1) return; else if (n.tagName === 'IMG') out += n.alt; else if (n.tagName === 'BR') out += '\n';
      else { const line = /^(DIV|P|LI)$/.test(n.tagName); if (line && out && !out.endsWith('\n')) out += '\n'; n.childNodes.forEach(walk); if (line && out && !out.endsWith('\n')) out += '\n'; }
    };
    if (el) walk(el);
    return out.replace(/[\u200B\uFEFF]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  };
  // Icons are a data-icon on some builds and an svg title on others.
  const icons = (el) => (el ? [...(el.dataset.icon ? [el] : []), ...el.querySelectorAll('[data-icon], svg > title')].filter((e) => !e.closest('[data-testid="chat-msg-symbol"]')).map((e) => e.dataset?.icon ?? e.textContent.trim()).join(' ').toLowerCase() : '');
  /** Where to press, or null when something lies over it. */
  const aim = (el) => { if (!el) return null; const r = el.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2), top = r.width && document.elementFromPoint(x, y); return top && (el.contains(top) || top.contains(el)) ? { x, y } : null; };
  const shown = (el) => el.getClientRects().length > 0;
  const head = () => { const h = one('head'); return h ? (h.getAttribute('title') || read(h)).trim() : ''; };
  const words = (el) => (el ? el.tagName === 'INPUT' ? el.value : read(el) : null);
  /** Puts the cursor in it with everything in it selected, so the next thing typed takes its place. */
  const pick = (el) => { if (!el) return false; el.focus(); if (el.tagName === 'INPUT') el.select(); else getSelection().selectAllChildren(el); return document.activeElement === el; };
  const name = (row) => one('title', row)?.getAttribute('title').trim() ?? '';
  // The list only draws what is in view and in any order, so the place on the screen decides.
  const list = () => { const pane = one('pane'), grid = one('grid'); if (!pane || !grid) return []; const y0 = pane.scrollTop - pane.getBoundingClientRect().top; return all('row', grid).map((el) => ({ el, y: Math.round(el.getBoundingClientRect().top + y0) })).sort((p, q) => p.y - q.y); };

  const state = (row) => {
    const m = one('meta', row), i = icons(m), said = m ? [...m.querySelectorAll('[aria-label], [title]')].map((e) => e.getAttribute('aria-label') || e.title).join(' ') : '';
    if (/message-fail/.test(i)) return 'failed';
    if (/dblcheck|ic-check|msg-check|ic-done|ic-read|ic-delivered/.test(i) || /\b(sent|delivered|read)\b|enviado|entregado|le[ií]do/i.test(said)) return 'sent';
    return /msg-time|ic-schedule/.test(i) || /pending|pendiente/i.test(said) ? 'pending' : null;
  };
  const messages = () => {
    const seen = new Set(), out = [];
    for (const row of all('msg', one('panel') ?? document.createElement('i'))) {
      const id = (row.dataset.id ? row : row.querySelector('[data-id]') ?? row.closest('[data-id]'))?.dataset.id ?? '', long = /^(true|false)_[^_]+@/.exec(id);
      if ((!long && !/^[0-9A-Za-z]{16,}$/.test(id)) || seen.has(id)) continue; // a date or a notice, no message
      seen.add(id);
      const st = state(row), mine = one('out', row) ? true : one('into', row) ? false : st || row.matches('.message-out') || row.querySelector('.message-out') || one('you', row) ? true : long ? long[1] === 'true' : false;
      out.push({ row, id, mine, st });
    }
    return out;
  };
  const body = (row) => {
    for (const s of S.text) { // without the message it answers to
      const own = [...row.querySelectorAll(s)].filter((e) => !e.closest('[data-testid="quoted-message"], [aria-label="Quoted message"], [aria-label="Mensaje citado"]')).map(read).filter(Boolean).sort((p, q) => q.length - p.length);
      if (own.length) return own[0];
    }
    return read(one('caption', row));
  };

  switch (op) {
    case 'state': return one('in') ? 'on' : one('code') ? 'scan' : 'loading'; // the list wins: whoever sees chats is signed in
    case 'notice': { const d = all('modal').find(shown); return d ? { x: aim(one('close', d)) } : null; }
    case 'tab': { const t = one(a.key), on = all('tabs').find((b) => b.getAttribute('aria-selected') === 'true'); return t && on && t !== on ? aim(t) : null; }
    case 'scroll': { const p = one('pane'); if (p) p.scrollTop = a.y; return null; }
    case 'list': {
      const p = one('pane'), rows = list();
      // Under "Messages" a search shows one line for each message with the word in it, with the name of its chat: no chats of their own.
      const cut = p && [...p.querySelectorAll('*')].find((e) => !e.children.length && /^(messages|mensajes)$/i.test(e.textContent.trim()) && !rows.some((r) => r.el.contains(e) && name(r.el)));
      const end = cut ? cut.getBoundingClientRect().top + p.scrollTop - p.getBoundingClientRect().top : null;
      return { y: p?.scrollTop ?? 0, step: Math.round((p?.clientHeight ?? 0) * 0.8), done: !p || p.scrollTop + p.clientHeight >= p.scrollHeight - 4, end,
        rows: rows.filter((r) => name(r.el)).map(({ el, y }) => {
          const b = one('unread', el), l = one('last', el);
          // Only a tick says that the last message is ours.
          return { y, name: name(el), last: squash(read(l)).slice(0, 200), time: squash(read(one('time', el))), unread: b ? parseInt(b.textContent, 10) || 1 : 0, mine: /msg-(dbl)?check|msg-time|status-(dbl)?check|status-time|ic-(dbl)?check|ic-done|ic-read|ic-delivered|ic-schedule|message-fail/.test(icons(l)) };
        }) };
    }
    case 'row': { const r = list().find((x) => name(x.el) === a.name); r?.el.scrollIntoView({ block: 'nearest' }); return aim(r?.el); }
    case 'search': { const s = one('search'); return { ok: a.pick ? pick(s) : Boolean(s), text: words(s) ?? '' }; }
    case 'box': { const b = one('box'); return { head: head(), text: words(b), ok: a?.pick ? pick(b) : false }; }
    case 'paste': {
      const b = one('box'); if (!b || words(b) || !pick(b)) return false;
      const d = new DataTransfer(); d.setData('text/plain', a.text);
      b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); return true;
    }
    case 'send': { const m = messages(); return { head: head(), text: words(one('box')), ids: m.map((x) => x.id), at: aim(one('send')) }; }
    case 'sent': { // what is ours below everything that was there before
      const m = messages(), old = new Set(a.ids);
      return { head: head(), text: words(one('box')), mine: m.slice(m.findLastIndex((x) => old.has(x.id)) + 1).filter((x) => x.mine).map((x) => ({ st: x.st, text: body(x.row) })) };
    }
    case 'open': messages().slice(-a.limit).forEach((m) => one('more', m.row)?.click()); return null; // long messages are folded
    case 'messages': return { head: head(), messages: messages().slice(-a.limit).map(({ row, mine }) => {
      const kind = ['sticker', 'voice note', 'file', 'video', 'photo', 'audio', 'location', 'contact', 'poll'].find((k) => one(k, row)) ?? (/keyboard-voice|ptt/.test(icons(row)) ? 'voice note' : ''), text = body(row);
      return { from: mine ? 'me' : 'them', text: [kind && `[${kind}]`, text].filter(Boolean).join(' '), time: /^\[([^\]]+)\]/.exec(one('pre', row)?.dataset.prePlainText ?? '')?.[1] ?? /\d{1,2}[:.]\d{2}(\s*[ap]\.?m\.?)?/i.exec(read(one('meta', row)))?.[0] ?? '' };
    }).filter((m) => m.text) };
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** A name to compare: only what nobody can see is left out, and a phone number is its digits. */
const clean = (s) => { const t = squash(String(s ?? '').normalize('NFC').replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')); return /^\+?[\d\s().-]{7,}$/.test(t) ? t.replace(/\D/g, '') : t; };
const same = (a, b) => clean(a) !== '' && clean(a) === clean(b);
/** Is this bubble that text? WhatsApp draws *bold* and lists without their marks and folds a long text. */
const bubble = (shown, text) => {
  const bare = (s) => { const all = String(s).replace(/^\s*(\d+\.|[-*•>])\s+/gm, ''), t = all.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase(); return t || squash(all); };
  const a = bare(shown), b = bare(text); return a === b || (a.length > 60 && b.startsWith(a.slice(0, 60)));
};
/** Days since a time in the list. WhatsApp keeps pinned chats on top, this puts them back in line. */
function ago(label) {
  const t = label.toLowerCase(), now = new Date(), day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(t);
  let m = /^(\d{1,2})[:.](\d{2})(?:\s*([ap])\.?m)?/.exec(t);
  if (m) return (now.getHours() * 60 + now.getMinutes() - (m[3] ? (m[1] % 12) + (m[3] === 'p' ? 12 : 0) : +m[1]) * 60 - m[2]) / 1440;
  if (t === 'yesterday') return 1.5;
  if (day >= 0) return ((now.getDay() - day + 7) % 7 || 7) + 0.5;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(t); if (!m) return 1e6;
  const [d, mo] = m[2] > 12 ? [m[2], m[1]] : [m[1], m[2]]; return (now - new Date(m[3] < 100 ? 2000 + +m[3] : +m[3], mo - 1, d)) / 86400e3;
}

module.exports = (electron, { url = 'https://web.whatsapp.com', onState, icon } = {}) => {
  const { app, BrowserWindow, session, shell } = electron;
  let win, ses, now = 'off', linking = false, hiding, leaving = false, cleared = 0, last = Promise.resolve();
  const turn = (work) => { const p = last.then(work); last = p.catch(() => {}); return p; }; // one job at a time, so two never mix their chats
  const set = (s) => { if (s === now || leaving) return; now = s; try { onState?.(s); } catch {} };
  const until = async (find, ms, every = 120) => { for (const end = Date.now() + ms; ;) { const hit = await find(); if (hit || Date.now() > end) return hit; await sleep(every); } };
  /** Looks in the page. What goes along is always JSON, never code. */
  const ask = async (op, a = {}) => {
    try { return await Promise.race([win.webContents.executeJavaScriptInIsolatedWorld(7, [{ code: `(${inPage})(${JSON.stringify(SEL)}, ${JSON.stringify(op)}, ${JSON.stringify(a)})` }]), sleep(10_000).then(() => { throw new Error('no answer'); })]); } catch (cause) { throw new Error('WhatsApp Business does not answer right now.', { cause }); }
  };
  const press = ({ x, y }) => { const at = { x, y, button: 'left', clickCount: 1 }; for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, ...at }); };

  async function open() {
    await app.whenReady();
    if (win || leaving) return;
    ses = session.fromPartition('persist:wa-business');
    // A plain Chrome in English: WhatsApp refuses others, and the labels it is found by are English.
    const os = { darwin: 'Macintosh; Intel Mac OS X 10_15_7', win32: 'Windows NT 10.0; Win64; x64' }[process.platform] ?? 'X11; Linux x86_64';
    ses.setUserAgent(`Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`, 'en-GB,en');
    // Keeping its own storage is all it needs. No notifications: Jarvis tells the owner himself.
    ses.setPermissionRequestHandler((wc, what, done) => done(what === 'persistent-storage')); ses.setPermissionCheckHandler((wc, what) => what === 'persistent-storage');
    win = new BrowserWindow({ width: 1200, height: 860, minWidth: 900, minHeight: 620, show: false, title: 'WhatsApp Business', autoHideMenuBar: true, ...(icon && { icon }), webPreferences: { session: ses, contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
    const wc = win.webContents, outside = (to) => { if (/^https:\/\//.test(to)) shell.openExternal(to); };
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(({ url: to }) => { outside(to); return { action: 'deny' }; });
    wc.on('will-navigate', (e, to) => { if (new URL(to).origin !== new URL(url).origin) { e.preventDefault(); outside(to); } });
    win.on('page-title-updated', (e) => e.preventDefault());
    win.on('close', (e) => { if (!leaving) { e.preventDefault(); win.hide(); } });
    const load = () => { if (!leaving) win?.loadURL(url).catch(() => {}); };
    wc.on('did-fail-load', (e, code, why, to, main) => { if (main && code !== -3) { set('loading'); setTimeout(load, 10_000); } }); // no internet yet
    // The page fell over: a new window, because a hidden one no longer takes the mouse after that.
    wc.on('render-process-gone', () => { const old = win; win = null; set('loading'); setImmediate(() => { if (!old.isDestroyed()) old.destroy(); }); setTimeout(() => open().catch(() => {}), 5000); });
    set('loading'); load(); watch(win);
  }
  async function watch(mine) {
    while (!leaving) {
      await sleep(700); const s = await ask('state').catch(() => null); if (leaving || win !== mine) return; if (!s) continue;
      if (s === 'on' && now !== 'on') try { writeFileSync(join(ses.getStoragePath(), 'linked'), ''); } catch {} // from now on it opens by itself, hidden, with Jarvis
      set(s);
      if (s === 'on' && linking) { linking = false; hiding = setTimeout(() => win?.hide(), 5000); }
    }
  }
  app.on('before-quit', () => { leaving = true; }); // or the window that only hides would keep the app open
  app.whenReady().then(() => { if (existsSync(join(session.fromPartition('persist:wa-business').getStoragePath(), 'linked'))) return open(); }).catch(() => {});

  /** Waits until the chats are there and clears what lies over them. */
  async function ready() {
    if (now === 'loading') await until(() => now !== 'loading', 30_000);
    if (now === 'off') throw new Error('WhatsApp Business is not linked yet. The owner has to scan the code once.');
    if (now === 'scan') throw new Error('WhatsApp Business is signed out. The owner has to scan the code again.');
    if (now !== 'on') throw new Error('WhatsApp Business is still loading. Try again in a minute.');
    for (let i = 0; i < 4; i++) { // "what's new" and the like: only ever the cross, never a button that agrees to something
      const n = await ask('notice'); if (!n) break;
      if (!n.x || i === 3) throw new Error('WhatsApp Business shows a notice that the owner has to look at. Open its window.');
      press(n.x); await sleep(350);
    }
    if ((await ask('search')).text) await search('');
    await sleep(Math.max(0, cleared + 700 - Date.now())); // all chats are back a moment after the search box is empty
    await tab('all');
  }
  async function tab(key) { const at = await ask('tab', { key }); if (at) { press(at); await sleep(350); } await ask('scroll', { y: 0 }); await sleep(120); }

  /** Types in the search box over the chats and waits for the list to settle. '' brings all chats back. */
  async function search(words) {
    if ((await ask('search')).text.toLowerCase() === words.toLowerCase()) return;
    const sig = async () => JSON.stringify((await ask('list')).rows.map((r) => [r.y, r.name])), before = await sig();
    if (!(await ask('search', { pick: true })).ok) throw new Error('The search box of WhatsApp Business is not there.');
    await sleep(70); // an editor needs a moment to see where the cursor is
    if (words) await win.webContents.insertText(words); else win.webContents.delete();
    if (!(await until(async () => clean((await ask('search')).text) === clean(words), 2000))) throw new Error('The search box of WhatsApp Business does not take the name.');
    if (!words) { cleared = Date.now(); return; }
    const began = Date.now(); let old = '', still = 0;
    while (still < 3 && Date.now() - began < 6000) { await sleep(130); const s = await sig(); still = s === old && (s !== before || Date.now() - began > 1500) ? still + 1 : 0; old = s; }
  }
  /** The chats of the list as it is now, further down as far as needed. */
  async function rows(limit, screens = 15) {
    const all = new Map(); let end = Infinity;
    for (let i = 0; i < screens; i++) {
      const p = await ask('list'); if (p.end !== null) end = Math.min(end, p.end);
      for (const r of p.rows) all.set(`${r.y} ${r.name}`, { ...r, at: p.y });
      if (p.done || end < Infinity || all.size >= limit) break;
      await ask('scroll', { y: p.y + p.step }); await sleep(150);
    }
    return [...all.values()].filter((r) => r.y < end).sort((a, b) => a.y - b.y);
  }
  /** Who could be meant. Jarvis hears names, so when nothing fits it looks for how the name begins. */
  async function near(name) {
    const w = clean(name).toLowerCase(), first = w.split(' ')[0], rank = (r) => { const n = clean(r.name).toLowerCase(); return n === w ? 0 : n.startsWith(w) ? 1 : n.includes(w) ? 2 : 3; };
    for (const words of new Set([squash(name).toLowerCase(), first, first.slice(0, 3)])) { await search(words); const hit = await rows(40, 4); if (hit.length) return hit.sort((a, b) => rank(a) - rank(b)).slice(0, 5); }
    return [];
  }
  const plain = ({ name, last: text, time, unread, mine }) => ({ name, last: text, time, unread, mine });

  /** Opens the one chat with exactly this name and gives the name back as WhatsApp shows it. */
  async function go(asked) {
    if (!clean(asked)) throw new Error('Say which chat.');
    await ready();
    try {
      const top = (await rows(1)).filter((r) => same(r.name, asked)); // some names (emoji) are not found by a search
      await search(squash(asked)); let hits = (await rows(200, 8)).filter((r) => same(r.name, asked));
      if (!hits.length && top.length) { await search(''); await sleep(700); hits = top; }
      if (hits.length > 1 || top.length > 1) throw new Error(`More than one chat is called "${asked}" (${(hits.length > 1 ? hits : top).map((r) => `"${r.name}" ${r.time}`.trim()).join(', ')}), so I can not tell which one is meant.`);
      if (!hits.length) { const like = await near(asked); throw new Error(`No chat is called exactly "${asked}".${like.length ? ` Close to it: ${like.map((r) => `"${r.name}"`).join(', ')}.` : ''}`); }
      const { name, at } = hits[0];
      for (let i = 0; i < 2; i++) { // the list can move under the mouse when a message comes in
        await ask('scroll', { y: at }); await sleep(120); await ask('row', { name }); await sleep(80);
        const spot = await ask('row', { name }); if (spot) press(spot);
        if (await until(async () => same((await ask('box')).head, name), 3000)) return name;
      }
      throw new Error(`The chat "${name}" did not open.`);
    } finally { if (now === 'on') await search('').catch(() => {}); }
  }
  const settled = (name) => until(async () => { const p = await ask('send'); return same(p.head, name) && p.ids.length; }, 1500); // a new chat has no messages, so this may end empty
  const other = (name) => new Error(`Another chat than "${name}" is open, so nothing was sent.`);

  /** Takes our own text out of the box again, and nothing but our own text. */
  async function wipe(name, text) {
    const b = await ask('box', { pick: true });
    if (b.ok && b.text && (squash(b.text) === squash(text) || (same(b.head, name) && squash(text).includes(squash(b.text))))) { await sleep(70); win.webContents.delete(); await sleep(150); }
  }

  return {
    state: async () => now,
    async link() {
      const had = win; await open(); if (!win) return;
      if (had && now === 'scan') win.reload(); // an old code is no longer good
      clearTimeout(hiding); linking = true; win.show();
    },
    async show() { await open(); clearTimeout(hiding); linking = false; win?.show(); },
    chats: ({ unread = false, limit = 20 } = {}) => turn(async () => {
      await ready(); if (unread) await tab('new');
      const all = await rows(limit, unread ? 15 : 30); await tab('all');
      return all.filter((r) => !unread || r.unread).sort((a, b) => ago(a.time) - ago(b.time)).slice(0, limit).map(plain);
    }),
    /** Opens the chat, which marks it as read: the other side can see that. Reads what WhatsApp has drawn, about the last 20 to 50. */
    read: (asked, { limit = 15 } = {}) => turn(async () => {
      const name = await go(asked); await settled(name); await ask('open', { limit }); await sleep(200);
      const r = await ask('messages', { limit }); if (!same(r.head, name)) throw new Error(`The chat "${name}" did not stay open.`);
      return { name, messages: r.messages };
    }),
    find: (name) => turn(async () => { if (!clean(name)) return []; await ready(); try { return (await near(name)).map(plain); } finally { await search('').catch(() => {}); } }),
    send: (asked, words) => turn(async () => {
      const text = String(words ?? '').replace(/\r\n?/g, '\n').trim(); if (!text) throw new Error('There is no text to send.');
      const name = await go(asked), wrote = () => until(async () => squash((await ask('box')).text) === squash(text), 2000);
      await settled(name); await sleep(200);
      const b = await ask('box', { pick: true });
      if (!same(b.head, name)) throw other(name);
      if (b.text === null || !b.ok) throw new Error(`There is no message box in the chat "${name}", so nothing was sent.`);
      if (b.text) throw new Error(`There is an unsent text in the box of the chat "${name}". I left it alone and sent nothing.`);
      await sleep(70);
      // More than one line goes in as one paste: an enter in between would send half of it.
      let there = false; if (!text.includes('\n')) { await win.webContents.insertText(text); there = await wrote(); }
      if (!there && (await ask('paste', { text }))) there = await wrote();
      if (!there) { await wipe(name, text); throw new Error(`The text did not get into the box of the chat "${name}", so nothing was sent.`); }
      const p = await until(async () => { const s = await ask('send'); return s.at || !same(s.head, name) ? s : null; }, 3000);
      if (!p) { await wipe(name, text); throw new Error('The Send button is not there, so nothing was sent.'); }
      if (!same(p.head, name)) { await wipe(name, text); throw other(name); }
      if (squash(p.text) !== squash(text)) throw new Error(`The text in the box of the chat "${name}" changed, so nothing was sent.`);

      press(p.at); // once, whatever happens next
      const unclear = new Error(`It is unclear if the message to "${name}" went out. Look at the chat before sending it again.`), began = Date.now(); let left = true;
      while (Date.now() - began < 20_000) {
        await sleep(150); const s = await ask('sent', { ids: p.ids }).catch(() => null); if (!s) continue; if (!same(s.head, name)) throw unclear;
        const own = s.mine.find((m) => bubble(m.text, text));
        if (own?.st === 'failed') throw new Error(`WhatsApp could not send the message to "${name}".`);
        // A bubble with the clock on it is in WhatsApp's own queue and goes out when the internet is back.
        if (own && (own.st === 'sent' || Date.now() - began > 5000)) return { sent: true, name, text, ...(own.st === 'pending' && { pending: true }) };
        if (left && !own && squash(s.text) === squash(text) && Date.now() - began > 4000) { left = false; await wipe(name, text).catch(() => {}); if ((await ask('sent', { ids: p.ids }).catch(() => null))?.mine.length === 0) throw new Error(`The Send button did not work, so the message to "${name}" was not sent.`); }
      }
      throw unclear;
    }),
    async quit() { leaving = true; clearTimeout(hiding); ses?.flushStorageData(); if (win && !win.isDestroyed()) win.destroy(); win = null; now = 'off'; },
  };
};
