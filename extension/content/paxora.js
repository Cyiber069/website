// Paxora (app.paxora.io), the shop's checkout: reads the unfinished checkouts the owner sees there, so the
// agent can send them the owner's reminder. It only reads. It never clicks a button that changes anything.
//
// This page was never seen from the outside (it sits behind the owner's sign in), so nothing here depends
// on class names. People are found three ways and merged by email or number:
//   1. the data the page was built from (Next.js writes it into the page as text),
//   2. the rows on screen (any row, card or line that holds an email or a phone number),
//   3. a person's own page, when the list shows no number.
// When nothing is found the answer carries the shape of the page (tags and lengths, no customer text), which
// the Recovery screen can copy so the reader can be fixed without a screenshot.
(() => {
  if (globalThis.__acxPaxora) return;
  globalThis.__acxPaxora = true;
  if (window.top !== window) return;

  const loadedAt = Date.now();
  const STALE_MS = 20 * 60_000; // the list is read fresh: a tab that sat open is loaded again first
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;
  const EMAIL_ALL = new RegExp(EMAIL.source, 'g');
  const digitsOf = (s) => String(s || '').replace(/\D/g, '');
  const clean = (s, max = 120) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const DONE = /\b(?:recovered|completed|complete|paid|converted|purchased|ordered|order placed|fulfilled|succeeded|successful)\b/i;
  const PRODUCT = /\b(?:\d{3,4}\s?w|kit|bundle|battery|charger|controller|motor|wheel|rim|ebike|e bike|bike|inch|ah)\b|\d{2}(?:\.\d)?\s?(?:"|″|in\b)/i;
  // Words of the page itself that look like a name ("Copy link", "Not sent").
  const LABEL = /^(?:abandoned|recovered|pending|open|opened|completed|complete|paid|unpaid|view|copy|copied|copy link|details|email sent|sent|not sent|guest|unknown|customer|customers|checkout|checkouts|actions?|status|total|date|name|phone|email|country|cart|carts|order|orders|recovery|recovery link|link|send|resend|n\/a|none|yes|no|new|live|test|today|yesterday|all|filter|export|search|previous|next|store|shop|amount|value|items?|products?|created|updated|last seen|time|step|information|shipping|payment|contact|card|klarna|standard|express|free)$/i;

  /** A phone number written out: "+48 600 100 200", "07700 900123". Never a date, a time or a price. */
  function phoneIn(chunk) {
    const s = clean(chunk, 60);
    if (!/^\+?[\d\s().-]{8,22}$/.test(s)) return null;
    // A bare run of digits is more often an order or customer id than a number: a phone starts with + or 0, or is written in groups.
    if (/^[1-9]\d+$/.test(s)) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(s) || /\d{1,2}[/.]\d{1,2}[/.]\d{2,4}/.test(s) || /\d[.,]\d{2}$/.test(s)) return null;
    const d = digitsOf(s);
    if (d.length < (s.startsWith('+') ? 8 : 9) || d.length > 15) return null;
    return s;
  }

  let regions = null;
  /** "Poland" to "PL". Country names look like first names to a reader that cannot see column titles. */
  function countryCode(nameOrCode) {
    const s = clean(nameOrCode, 60);
    if (/^[A-Z]{2}$/.test(s)) return s;
    if (!regions) {
      regions = new Map();
      try {
        const names = new Intl.DisplayNames(['en'], { type: 'region' });
        for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
          const code = String.fromCharCode(a, b);
          const n = names.of(code);
          if (n && n !== code) regions.set(n.toLowerCase(), code);
        }
        for (const [n, c] of [['uk', 'GB'], ['usa', 'US'], ['united states of america', 'US'], ['great britain', 'GB'], ['england', 'GB'], ['scotland', 'GB'], ['wales', 'GB'], ['holland', 'NL'], ['czech republic', 'CZ'], ['turkey', 'TR']]) regions.set(n, c);
      } catch { /* no Intl here: countries are simply not recognised */ }
    }
    return regions.get(s.toLowerCase()) || null;
  }

  /** "2 hours ago", "yesterday", an ISO time, "28 Dec 2026, 21:14", seconds or milliseconds: a time in ms, or null. */
  function timeOf(v) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      const ms = v > 1e11 ? v : v > 1e8 ? v * 1000 : 0;
      return ms && ms <= Date.now() + 60_000 ? ms : null;
    }
    const s = clean(v, 60).replace(/^\$D/, '');
    if (!s) return null;
    const rel = /(\d+|an?)\s*(sec|second|min|minute|hour|hr|h|day|d|week|wk|month)s?\b\.?\s*ago/i.exec(s);
    if (rel) {
      const n = /^an?$/i.test(rel[1]) ? 1 : Number(rel[1]);
      const unit = rel[2].toLowerCase();
      const ms = unit.startsWith('sec') ? 1000 : unit.startsWith('min') ? 60_000 : /^(hour|hr|h)$/.test(unit) ? 3_600_000 : /^(day|d)$/.test(unit) ? 86_400_000 : /^(week|wk)$/.test(unit) ? 604_800_000 : 2_592_000_000;
      return Date.now() - n * ms;
    }
    if (/^just now$|^now$/i.test(s)) return Date.now();
    if (/^yesterday\b/i.test(s)) return Date.now() - 86_400_000;
    // Only text shaped like a date: "3000W Bundle" must never read as the year 3000.
    const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})(.*)$/.exec(s);
    if (!dmy && !/\d{4}-\d{2}-\d{2}/.test(s) && !/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b/i.test(s)) return null;
    // 29/12/2026 is day first (the shop is British). Chrome on its own reads it month first or not at all.
    const t = dmy ? Date.parse(`${dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}${/\d{1,2}:\d{2}/.test(dmy[4]) ? `T${/(\d{1,2}:\d{2})/.exec(dmy[4])[1].padStart(5, '0')}` : ''}`) : Date.parse(s);
    return Number.isFinite(t) && t <= Date.now() + 60_000 && t > Date.now() - 400 * 86_400_000 ? t : null;
  }

  // ---- 1. the data the page was built from ---------------------------------------------------------------

  /** The text Next.js put in the page (or in a fetched page's HTML). */
  function pageData(html) {
    let out = '';
    const push = (t) => {
      const m = /self\.__next_f\.push\(([\s\S]*)\)\s*;?\s*$/.exec(t);
      if (!m) return;
      try { const arr = JSON.parse(m[1]); if (typeof arr[1] === 'string') out += arr[1]; } catch { /* not a data push */ }
    };
    if (typeof html === 'string') {
      for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (/application\/(?:ld\+)?json/i.test(m[1])) out += `\n${m[2]}\n`;
        else push(m[2]);
      }
    } else {
      for (const s of document.scripts) {
        if (s.src) continue;
        const t = s.textContent || '';
        if (/json/i.test(s.type || '')) out += `\n${t}\n`;
        else if (t.includes('__next_f')) push(t);
      }
    }
    return out.slice(0, 4_000_000);
  }

  /** Every object in the text that belongs to exactly one person (the widest one around each email or number). */
  function personObjects(text) {
    if (!text || (!EMAIL.test(text) && !/phone|mobile/i.test(text))) return [];
    // One pass: where every { ... } starts and ends, strings skipped.
    const ranges = [];
    const stack = []; // open objects (their place in ranges) and open arrays (-1)
    let inStr = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      if (inStr) { if (ch === 92) i++; else if (ch === 34) inStr = false; continue; }
      if (ch === 34) inStr = true;
      else if (ch === 123) {
        let parent = -1;
        for (let k = stack.length - 1; k >= 0; k--) if (stack[k] >= 0) { parent = stack[k]; break; }
        stack.push(ranges.push({ s: i, e: -1, p: parent, arr: stack.length > 0 && stack[stack.length - 1] === -1 }) - 1);
      } else if (ch === 91) stack.push(-1);
      else if (ch === 93) { if (stack[stack.length - 1] === -1) stack.pop(); }
      else if (ch === 125 && stack.length && stack[stack.length - 1] >= 0) ranges[stack.pop()].e = i;
    }
    const idsIn = (r) => {
      const body = text.slice(r.s, r.e + 1);
      const ids = new Set((body.match(EMAIL_ALL) || []).map((e) => e.toLowerCase()));
      for (const m of body.matchAll(/"[^"]*(?:phone|mobile|whatsapp)[^"]*"\s*:\s*"(\+?[\d\s().-]{8,22})"/gi)) ids.add(`p${digitsOf(m[1]).slice(-9)}`);
      return ids;
    };
    const out = [];
    const taken = new Set();
    const hits = [...text.matchAll(/"[^"]*(?:e?mail|phone|mobile|whatsapp)[^"]*"\s*:\s*"[^"]{5,}"/gi)].slice(0, 2000);
    for (const hit of hits) {
      // The innermost object around this field, then outwards while it is still about one person.
      let at = -1;
      for (let i = ranges.length - 1; i >= 0; i--) if (ranges[i].e > hit.index && ranges[i].s < hit.index) { at = i; break; }
      if (at < 0) continue;
      // One email at most. With no email, one number at most. (Two numbers beside one email are still one person.)
      const one = (ids) => { const em = [...ids].filter((x) => x.includes('@')).length; return ids.size > 0 && ids.size <= 3 && (em === 1 || (em === 0 && ids.size === 1)); };
      if (!one(idsIn(ranges[at]))) continue;
      // Outwards to the checkout this contact belongs to, and no further: an entry of a list is one checkout,
      // and what lies above it is the whole list. With no list around it, two levels at most.
      for (let up = 0; up < 2 && !ranges[at].arr && ranges[at].p >= 0 && ranges[ranges[at].p].e > 0 && one(idsIn(ranges[ranges[at].p])); up++) at = ranges[at].p;
      // The signed in owner, the shop or a team member in the page data is not a customer.
      if (/"(?:user|me|session|account|owner|profile|merchant|staff|member|admin|team|store|shop|organi[sz]ation)"\s*:\s*$/i.test(text.slice(Math.max(0, ranges[at].s - 40), ranges[at].s))) continue;
      if (taken.has(at)) continue;
      taken.add(at);
      try { out.push(JSON.parse(text.slice(ranges[at].s, ranges[at].e + 1))); } catch { /* not plain data */ }
      if (out.length >= 400) break;
    }
    return out;
  }

  /** Every plain value of an object with the path of its keys: [["customer.email", "a@b.c"], ...]. */
  function flat(o, path = '', out = [], depth = 0) {
    if (depth > 6 || out.length > 400) return out;
    if (Array.isArray(o)) { o.slice(0, 30).forEach((v, i) => flat(v, `${path}[${i}]`, out, depth + 1)); return out; }
    if (o && typeof o === 'object') { for (const [k, v] of Object.entries(o)) flat(v, path ? `${path}.${k}` : k, out, depth + 1); return out; }
    if (o !== null && o !== undefined && o !== '') out.push([path, o]);
    return out;
  }

  function fromObject(o) {
    const f = flat(o);
    const str = (re, test) => { for (const [k, v] of f) if (typeof v === 'string' && re.test(k) && (!test || test(v, k))) return v.trim(); return ''; };
    const leaf = (k) => k.replace(/\[\d+\]/g, '').split('.').pop() || '';
    const thing = /item|product|line|variant|shop|store|merchant|title|sku|method|rate|discount/i; // never a person's name
    const p = { src: 'data' };
    p.email = (str(/e?mail/i, (v) => EMAIL.test(v)) || '').toLowerCase();
    p.phone = str(/phone|mobile|whatsapp|tel/i, (v) => digitsOf(v).length >= 7) || str(/./, (v) => /^\+\d[\d\s-]{7,16}$/.test(v));
    const first = str(/./, (v, k) => /^(?:first[_ ]?name|firstname|given[_ ]?name)$/i.test(leaf(k)) && !thing.test(k));
    const last = str(/./, (v, k) => /^(?:last[_ ]?name|lastname|family[_ ]?name|surname)$/i.test(leaf(k)) && !thing.test(k));
    const full = str(/./, (v, k) => /^(?:name|full[_ ]?name|customer[_ ]?name|buyer[_ ]?name|display[_ ]?name)$/i.test(leaf(k)) && !thing.test(k) && !EMAIL.test(v) && /\p{L}/u.test(v) && !PRODUCT.test(v));
    p.name = clean([first, last].filter(Boolean).join(' ') || full, 80);
    p.first_name = clean(first || p.name.split(' ')[0] || '', 40);
    const countryRaw = str(/./, (v, k) => /^country(?:[_ ]?code)?$/i.test(leaf(k)));
    p.country = countryCode(countryRaw) || '';
    p.link = str(/recover|resume|checkout[_ ]?(?:url|link)|cart[_ ]?(?:url|link)|^url$|\.url$|link/i, (v, k) => /^https?:\/\//.test(v) && (/recover|resume/i.test(k) || /recover|resume|checkout|cart/i.test(v)));
    p.currency = (str(/currency/i, (v) => /^[A-Za-z]{3}$/.test(v)) || '').toUpperCase();
    for (const [k, v] of f) {
      const key = leaf(k);
      if (!p.started && /^(?:abandoned|created|started|last[_ ]?seen|last[_ ]?activity|updated)[_ ]?(?:at|on|time)?$/i.test(key) && !/item|product|line/i.test(k)) p.started = timeOf(v) || 0;
      if (/^(?:recovered|completed|paid|converted|ordered)[_ ]?(?:at|on)$|^order[_ ]?(?:id|name|number)$/i.test(key) && v) p.completed = true;
      if (/^(?:status|state|stage)$/i.test(key) && typeof v === 'string' && DONE.test(v)) p.completed = true;
      if (/^(?:recovered|completed|converted|is[_ ]?recovered|is[_ ]?completed)$/i.test(key) && v === true) p.completed = true;
      if (p.total === undefined && /total|amount|subtotal|value|price/i.test(key) && !/item|product|line|unit|shipping|tax|discount/i.test(k) && (typeof v === 'number' || /^\d+(?:[.,]\d+)?$/.test(String(v)))) {
        const n = Number(String(v).replace(',', '.'));
        if (Number.isFinite(n) && n > 0) p.total = String(/cent|minor/i.test(key) ? n / 100 : n);
      }
      if (/shop|store|merchant|domain/i.test(k) && typeof v === 'string' && /[a-z0-9-]+\.[a-z]{2,}/i.test(v)) (p.stores ||= []).push(v.toLowerCase());
    }
    const items = [];
    const seen = new Set();
    for (const [k, v] of f) {
      const m = /^(.*(?:items?|line_?items?|lines|products|cart)[^.]*\[\d+\])\.(?:title|name|product_?title|product_?name)$/i.exec(k);
      if (!m || typeof v !== 'string' || seen.has(m[1])) continue;
      seen.add(m[1]);
      const q = f.find(([kk]) => kk === `${m[1]}.quantity` || kk === `${m[1]}.qty`);
      items.push({ title: clean(v, 120), quantity: Number(q?.[1]) > 0 ? Number(q[1]) : 1 });
    }
    p.items = items.slice(0, 8);
    return p;
  }

  // ---- 2. the rows on screen -------------------------------------------------------------------------------

  /** The pieces of text in an element, one per text node. (innerText glues neighbours together when the page has no layout between them.) */
  function chunksOf(el, skip) {
    const out = [];
    if (!el) return out;
    const walker = (el.ownerDocument || document).createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode()) && out.length < 5000) {
      if (/^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.parentElement?.tagName || '')) continue;
      if (skip) { const s = n.parentElement?.closest(skip); if (s && el.contains(s) && s !== el) continue; }
      const t = (n.nodeValue || '').replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
    }
    return out;
  }
  const textOf = (el) => chunksOf(el).join('\n');
  const idsOf = (el) => {
    const t = textOf(el);
    const ids = new Set((t.match(EMAIL_ALL) || []).map((e) => e.toLowerCase()));
    if (!ids.size) for (const c of t.split(/[\n\t]+/)) { const ph = phoneIn(c); if (ph) ids.add(`p${digitsOf(ph).slice(-9)}`); }
    return ids;
  };

  /** The element that holds one person and nobody else: a table row, a card, a line of a list. */
  function rowElements(root) {
    const tabled = [...root.querySelectorAll('tbody tr, [role="row"]')].filter((r) => idsOf(r).size === 1);
    if (tabled.length) return tabled;
    const rows = new Set();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    let guard = 0;
    while ((n = walker.nextNode()) && guard++ < 20_000) {
      const t = n.nodeValue || '';
      if (!EMAIL.test(t) && !phoneIn(t)) continue;
      let el = n.parentElement;
      if (!el || el.closest('script,style,nav,header,footer,[role="navigation"]')) continue;
      const own = idsOf(el);
      if (own.size !== 1) continue;
      const id = [...own][0];
      while (el.parentElement && el.parentElement !== root && el.parentElement !== document.body) {
        // With one person on the list every parent holds "one person", up to the whole page: stop at the page's
        // own frame (its main area, a page heading, tabs, a big block), or the page title becomes their name.
        const par = el.parentElement;
        if (par.matches('main,[role="main"]') || par.querySelector('h1,[role="tablist"],nav') || chunksOf(par).length > 30) break;
        const up = idsOf(el.parentElement);
        if (up.size !== 1 || !up.has(id)) break;
        el = el.parentElement;
      }
      rows.add(el);
      if (rows.size >= 300) break;
    }
    return [...rows];
  }

  function fromRow(el) {
    const p = { src: 'row' };
    // Words on a button, a heading or a label are the page's own, never the customer's name or status.
    const chunks = chunksOf(el, 'button,[role="button"],[role="tab"],h1,label,select').map((c) => clean(c, 160)).filter(Boolean).slice(0, 60);
    const nameLike = (c) => /^[\p{L}][\p{L}'’.-]*(?: [\p{L}][\p{L}'’.-]*){0,3}$/u.test(c) && c.length >= 2 && !LABEL.test(c) && !PRODUCT.test(c) && !countryCode(c) && !/abandon|checkout|\bcarts?\b|recover|remind|shipping|payment|method|declined/i.test(c);
    // A table with column titles says where the name is: only that column gives one. No such column, no name.
    const heads = el.tagName === 'TR' ? [...(el.closest('table')?.querySelectorAll('thead th') || [])].map((h) => clean(h.textContent, 40)) : [];
    const nameCol = heads.findIndex((h) => /customer|name|buyer|shopper|contact/i.test(h) && !/e-?mail|phone|product|item/i.test(h));
    const headName = heads.length && el.cells && heads.length === el.cells.length ? (nameCol >= 0 ? chunksOf(el.cells[nameCol]).map((c) => clean(c, 80)).find(nameLike) || '' : '') : null;
    p.email = ((el.querySelector('a[href^="mailto:"]')?.getAttribute('href') || '').replace(/^mailto:/i, '').split('?')[0] || (textOf(el).match(EMAIL) || [''])[0]).toLowerCase();
    const tel = el.querySelector('a[href^="tel:"]')?.getAttribute('href') || '';
    const wa = /wa\.me\/(\d{8,15})/.exec(el.querySelector('a[href*="wa.me/"]')?.getAttribute('href') || '');
    p.phone = tel ? decodeURIComponent(tel.replace(/^tel:/i, '')) : wa ? `+${wa[1]}` : (chunks.map(phoneIn).find(Boolean) || '');
    for (const c of chunks) {
      if (EMAIL.test(c) || phoneIn(c) || /^https?:/i.test(c)) continue;
      if (countryCode(c) && (c.length > 2 || /^[A-Z]{2}$/.test(c))) { p.country ||= countryCode(c); continue; }
      const money = /^(?:([£$€]|[A-Z]{3}|zł)\s?)?(\d[\d\s.,]*\d|\d)(?:\s?([£$€]|[A-Z]{3}|zł))?$/.exec(c);
      if (money && (money[1] || money[3])) {
        if (p.total === undefined) {
          const cur = money[1] || money[3];
          p.total = money[2].replace(/\s/g, '').replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.');
          p.currency = { '£': 'GBP', '$': 'USD', '€': 'EUR', 'zł': 'PLN' }[cur] || cur;
        }
        continue;
      }
      if (timeOf(c)) { p.started ||= timeOf(c); continue; }
      if (DONE.test(c) && c.length <= 30) { if (!/not\s+(?:yet\s+)?(?:recovered|completed|converted|purchased|ordered|paid)|unrecovered|un ?paid|mark\s+as/i.test(c)) p.completed = true; continue; }
      if (!p.name && headName === null && nameLike(c)) p.name = clean(c, 80);
    }
    if (headName) p.name = headName;
    const dt = el.querySelector('time[datetime]')?.getAttribute('datetime');
    if (dt && timeOf(dt)) p.started = timeOf(dt);
    p.first_name = (p.name || '').split(' ')[0] || '';
    p.items = chunks.filter((c) => PRODUCT.test(c) && !EMAIL.test(c) && c.length <= 120 && !/^https?:/i.test(c)).slice(0, 4).map((title) => ({ title, quantity: 1 }));
    // The link back to their basket: a link out of Paxora, or any address on the row that says "recover".
    const urls = [];
    for (const node of [el, ...el.querySelectorAll('*')].slice(0, 300)) {
      for (const a of node.attributes || []) if (/^https?:\/\/\S+$/.test(a.value) && a.value.length < 600) urls.push(a.value);
      if (node.tagName === 'A' && /^https?:/i.test(node.href || '')) urls.push(node.href);
    }
    // (Never an address of this dashboard: the customer would land on the owner's sign in page.)
    const outside = urls.filter((u) => { try { return new URL(u).host !== location.host; } catch { return false; } });
    p.link = outside.find((u) => /recover|resume/i.test(u)) || outside.find((u) => /checkout|cart/i.test(u)) || '';
    // Which shop the basket belongs to: only a basket link says so. A picture, an avatar or a wa.me link does not.
    p.stores = outside.filter((u) => /recover|resume|checkout|cart/i.test(u)).map((u) => new URL(u).host.toLowerCase());
    for (const m of textOf(el).matchAll(/[a-z0-9-]+\.myshopify\.com/gi)) p.stores.push(m[0].toLowerCase());
    // Their own page on Paxora, where the number may be: the link around their name or email, or a plain "View".
    const links = [...el.querySelectorAll('a[href]')];
    const own = links.find((a) => { const t = clean(a.textContent, 200).toLowerCase(); return t && ((p.name && t.includes(p.name.toLowerCase())) || (p.email && t.includes(p.email))); })
      || links.find((a) => /^(?:view|details?|open|show|more)?$/i.test(clean(a.textContent, 40)));
    p.page = safePage(own ? own.href : el.tagName === 'A' ? el.href : '');
    return p;
  }

  /** A page of one checkout that is safe to open: under the list or named like one. Never a sign out, delete or export link. */
  function safePage(url) {
    try {
      const u = new URL(url, location.href);
      if (u.host !== location.host || /log-?out|sign-?out|delete|remove|destroy|export|download|cancel|refund|settings|billing|send|remind|archive|mark|dismiss|clear|notify|email|unsubscribe|approve|complete|restore/i.test(u.pathname + u.search)) return '';
      const base = location.pathname.replace(/\/+$/, '');
      const under = base.length > 1 && u.pathname.startsWith(`${base}/`) && !u.pathname.slice(base.length + 1).replace(/\/+$/, '').includes('/');
      return under || /abandon|checkout|cart|customer/i.test(u.pathname) ? u.href : '';
    } catch { return ''; }
  }

  // ---- merge -----------------------------------------------------------------------------------------------

  const keyOf = (p) => p.email || (p.phone ? `p${digitsOf(p.phone).slice(-9)}` : '');
  function merge(lists) {
    const by = new Map();
    for (const p of lists.flat()) {
      const k = keyOf(p);
      if (!k) continue;
      const alt = p.email && p.phone ? `p${digitsOf(p.phone).slice(-9)}` : '';
      const have = by.get(k) || (alt && by.get(alt));
      if (!have) { by.set(k, p); if (alt) by.set(alt, p); continue; }
      for (const f of ['email', 'phone', 'name', 'first_name', 'country', 'link', 'currency', 'total', 'started', 'page']) if (!have[f] && p[f]) have[f] = p[f];
      if (p.completed) have.completed = true;
      if (!have.items?.length && p.items?.length) have.items = p.items;
      have.stores = [...(have.stores || []), ...(p.stores || [])];
    }
    return [...new Set(by.values())];
  }

  /** The shape of the page with every letter and digit hidden: enough to fix the reader, nothing about a customer. */
  function shapeOf(rows, objects) {
    const mask = (s) => clean(s, 400).replace(/\p{L}/gu, 'a').replace(/\d/g, '9');
    const menuText = (t) => clean(t, 30).replace(EMAIL_ALL, 'a@a').replace(/\d/g, '9');
    // A path keeps its plain words. A part with a digit in it, or a long one, is an id or a name.
    const pathOf = (path) => path.split('/').map((seg) => (/\d/.test(seg) || seg.length > 24 ? ':id' : seg)).join('/').slice(0, 120);
    const skeleton = (el, depth = 0) => {
      if (!el || depth > 4) return '';
      const kids = [...el.children].slice(0, 8).map((k) => skeleton(k, depth + 1)).join('');
      return `<${el.tagName.toLowerCase()}${el.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}>${kids || mask(el.textContent || '').slice(0, 30)}</${el.tagName.toLowerCase()}>`;
    };
    const keys = new Set();
    for (const o of objects.slice(0, 5)) for (const [k] of flat(o)) keys.add(k.replace(/\[\d+\]/g, '[]'));
    const body = document.body ? textOf(document.body) : '';
    return {
      // Only what the page itself says (its menu, its tabs, its column titles). Row links, digits and emails never.
      path: pathOf(location.pathname),
      nav: [...document.querySelectorAll('nav a[href], aside a[href], header a[href], [role="navigation"] a[href]')].filter((a) => { try { return new URL(a.href).host === location.host; } catch { return false; } })
        .map((a) => `${menuText(a.textContent)} ${pathOf(new URL(a.href).pathname)}`).filter((v, i, all) => all.indexOf(v) === i).slice(0, 40),
      buttons: [...document.querySelectorAll('[role="tab"], nav button, aside button, header button')].map((b) => menuText(b.textContent)).filter((v, i, all) => v && all.indexOf(v) === i).slice(0, 30),
      words: ['abandon', 'recover', 'checkout', 'cart', 'incomplete', 'unfinished', 'customer', 'order'].filter((w) => body.toLowerCase().includes(w)),
      counts: { emails: new Set((body.match(EMAIL_ALL) || []).map((e) => e.toLowerCase())).size, tables: document.querySelectorAll('table').length, trs: document.querySelectorAll('tbody tr').length, role_rows: document.querySelectorAll('[role="row"]').length, rows: rows.length, objects: objects.length, data_chars: pageData().length },
      headers: [...document.querySelectorAll('thead th, [role="columnheader"]')].map((h) => menuText(h.textContent)).filter(Boolean).slice(0, 20),
      row: rows[0] ? skeleton(rows[0]).slice(0, 900) : '',
      keys: [...keys].slice(0, 80),
    };
  }

  const loggedOut = () => /^\/(?:login|signin|sign-in|auth)\b/i.test(location.pathname) || Boolean(document.querySelector('input[type="password"]'));
  // Where the list of unfinished checkouts is. Known two ways: the address says "abandon", or it is the page
  // the reader itself landed on after following the menu. Any other page is never read: a customers or orders
  // page also holds names and numbers, of people who bought.
  const norm = (u) => { try { const x = new URL(u, location.href); return x.origin + x.pathname.replace(/\/+$/, ''); } catch { return ''; } };
  const mem = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k) || ''; sessionStorage.setItem(k, v); } catch { /* storage blocked */ } return ''; };
  // We just came here through the menu: this page is the list. The mark is used once, so the next page the owner opens is not.
  if (Date.now() - Number(mem('acx_pax_went')) < 20_000) mem('acx_pax_list', norm(location.href));
  mem('acx_pax_went', '0');
  let tabShown = false;
  const onList = () => /abandon/i.test(location.pathname + location.search + location.hash) || (mem('acx_pax_list') && mem('acx_pax_list') === norm(location.href)) || tabShown;
  const NOT_THE_LIST = /setting|help|docs?\b|learn|guide|how\b|template|email|flow|automation|clear|delete|remove|export|log-?out|sign-?out/i;
  function listLink() {
    const links = [...document.querySelectorAll('a[href]')].filter((a) => { try { return new URL(a.href).host === location.host; } catch { return false; } })
      .filter((a) => !NOT_THE_LIST.test(`${a.getAttribute('href')} ${a.textContent}`) && norm(a.href) !== norm(location.href));
    const menu = (a) => Boolean(a.closest('nav,aside,header,[role="navigation"]'));
    return links.find((a) => /abandon/i.test(a.getAttribute('href') || '')) || links.find((a) => /abandon/i.test(a.textContent || ''))
      || links.find((a) => menu(a) && /\brecovery\b|incomplete|unfinished/i.test(`${a.getAttribute('href')} ${a.textContent}`));
  }

  async function read(shop) {
    if (loggedOut()) return { state: 'logged_out', detail: 'Paxora asks to sign in' };
    // The owner opened the list by hand: the menu entry for it points at this very page.
    if (!onList() && [...document.querySelectorAll('a[href]')].some((a) => norm(a.href) === norm(location.href) && /abandon/i.test(`${a.getAttribute('href')} ${a.textContent}`))) mem('acx_pax_list', norm(location.href));
    if (!onList()) {
      const link = listLink();
      // Twice at most in ten minutes: a link that never lands on the list must not reload the tab for ever.
      const tries = (mem('acx_pax_tries') || '').split(',').map(Number).filter((t) => Date.now() - t < 600_000);
      if (link && tries.length < 2) {
        mem('acx_pax_tries', [...tries, Date.now()].join(','));
        mem('acx_pax_went', String(Date.now()));
        setTimeout(() => location.assign(link.href), 50);
        return { state: 'navigating' };
      }
      // A tab on the page only shows another list. Nothing else is ever clicked.
      const tab = [...document.querySelectorAll('[role="tab"]')].find((b) => /abandon/i.test(b.textContent || ''));
      if (tab) { if (tab.getAttribute('aria-selected') !== 'true') { tab.click(); await sleep(1800); } tabShown = true; }
      if (!onList()) return { state: 'no_page', detail: 'The list of unfinished checkouts was not found on Paxora', shape: shapeOf([], []) };
    } else if (Date.now() - loadedAt > STALE_MS) {
      setTimeout(() => location.reload(), 50);
      return { state: 'navigating' };
    }
    // The list may still be drawing.
    let rows = [];
    let objects = [];
    for (let i = 0; i < 8; i++) {
      rows = rowElements(document.body);
      objects = personObjects(pageData());
      if (rows.length || objects.length) break;
      await sleep(1000);
    }
    let people = merge([objects.map(fromObject), rows.map(fromRow)]);
    // What one person's own page on Paxora adds: usually the number the list leaves out.
    const fromPage = async (url, email) => {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) return null;
      const html = await res.text();
      const found = personObjects(pageData(html)).map(fromObject).filter((x) => !email || !x.email || x.email === email);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      for (const el of doc.querySelectorAll('nav,header,footer,aside,[role="navigation"]')) el.remove(); // a support number in the page frame is not theirs
      const text = textOf(doc.body);
      // Only when the page shows one number: with two there is no telling which is the customer's.
      const phones = [...new Map([...[...doc.querySelectorAll('a[href^="tel:"]')].map((a) => decodeURIComponent(a.getAttribute('href').replace(/^tel:/i, ''))), ...text.split('\n').map(phoneIn).filter(Boolean)].map((ph) => [digitsOf(ph).slice(-9), ph])).values()];
      const mails = [...new Set((text.match(EMAIL_ALL) || []).map((e) => e.toLowerCase()))];
      return merge([[{ email: email || (mails.length === 1 ? mails[0] : ''), phone: phones.length === 1 ? phones[0] : '' }], found])[0] || null;
    };
    let looked = 0;
    for (const p of people) {
      if (p.phone || !p.page || p.completed || looked >= 8) continue;
      looked++;
      try { const more = await fromPage(p.page, p.email); if (more) for (const f of ['phone', 'name', 'first_name', 'country', 'link', 'started']) if (!p[f] && more[f]) p[f] = more[f]; } catch { /* their page did not load: the email is still enough for the list */ }
    }
    // A list of names only, each a link to the person's page: read those pages.
    const bare = people.length ? [] : [...document.querySelectorAll('tbody tr, [role="row"], li, a[href]')].filter((r) => !r.closest('nav,header,footer,[role="navigation"]')).map(fromRow).filter((r) => r.page && r.name);
    for (const r of bare.filter((x, i, all) => all.findIndex((y) => y.page === x.page) === i).slice(0, 10)) {
      try { const more = await fromPage(r.page, ''); if (more && keyOf(more)) people.push(merge([[more], [{ ...r, email: more.email, phone: more.phone }]])[0]); } catch { /* next one */ }
    }
    // Another shop of the owner's on the same Paxora account must never get this shop's message.
    const names = (shop?.names || []).map((n) => String(n).toLowerCase()).filter(Boolean);
    const body = document.body ? textOf(document.body).toLowerCase() : '';
    const mine = (h) => names.some((n) => h.includes(n));
    let otherShop = 0;
    people = people.filter((p) => {
      const hosts = [...new Set(p.stores || [])].filter((h) => !/paxora|stripe|whop|google|gstatic|cloudflare/i.test(h));
      if (hosts.length && !hosts.some(mine)) { otherShop++; return false; }
      p.store_seen = hosts.some(mine);
      return true;
    });
    const pageNamesShop = names.length ? names.some((n) => body.includes(n) || document.title.toLowerCase().includes(n)) : true;
    const shape = shapeOf(rows, objects);
    // Nobody read and the page does not say the list is empty: that is a list the reader cannot read, not an empty one.
    if (!people.length && !/\bno (?:abandoned|checkouts?|carts?|results?|data|records?)\b|nothing (?:here|yet|to show)|\bempty\b/i.test(document.body ? textOf(document.body) : '')) {
      // A page the reader only took for the list because it landed there: forget it, so the menu is tried again.
      if (!/abandon/i.test(location.pathname + location.search + location.hash)) mem('acx_pax_list', '');
      return { state: 'unread', detail: 'The list is open but no emails or numbers could be read from it', shape };
    }
    if (people.length && !pageNamesShop && !people.some((p) => p.store_seen)) return { state: 'wrong_store', detail: 'The Paxora tab does not show this shop', shape, other_shop: otherShop };
    return {
      state: 'ready',
      other_shop: otherShop,
      people: people.slice(0, 200).map((p) => ({
        name: clean(p.name, 80), first_name: clean(p.first_name, 40), email: clean(p.email, 160), phone: clean(p.phone, 40), country: p.country || '',
        total: p.total !== undefined ? String(p.total).slice(0, 20) : '', currency: clean(p.currency, 3), items: (p.items || []).slice(0, 8), link: /^https?:\/\//.test(p.link || '') ? String(p.link).slice(0, 600) : '',
        started: Number(p.started) || 0, completed: p.completed === true, via: p.src,
      })),
      shape,
    };
  }

  let busy = null;
  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    if (!msg || msg.acx !== true || msg.paxora !== 'read') return false;
    busy = (busy || Promise.resolve()).then(() => read(msg.shop)).catch((err) => ({ state: 'error', detail: String(err?.message || err).slice(0, 200) }));
    busy.then(respond);
    return true;
  });
  try { chrome.runtime.sendMessage({ acx: true, type: 'paxora', op: 'ready' }, () => void chrome.runtime.lastError); } catch { /* extension reloaded */ }
})();
