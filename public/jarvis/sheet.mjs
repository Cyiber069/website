// The owner's profit sheet, read live, so he never says a margin from memory. Which sheet it is stands in a private note
// on the laptop: a docs.google.com link and a line with its tabs, "Tabs: Summary, Prices, Orders". Never in this file.
const OLD = 10 * 60_000;
const link = /docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/;
import { live } from './mind.mjs';
const cache = new Map(); // id/tab -> { at, rows }

/** Lines of a csv file, with quotes, commas and line breaks inside a cell. */
export function csv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; if (c === '\n') rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows.filter((r) => r.some(Boolean));
}
const low = (s) => String(s).toLowerCase().replace(/(\d)\s*(?:watts?|w)\b/g, '$1w').replace(/(\d)\s*(?:amp hours?|ah)\b/g, '$1ah').replace(/(\d)\s*(?:volts?|v)\b/g, '$1v').replace(/[^a-z0-9.]+/g, ' ').trim();
/** Google leaves out the names of columns with only numbers in them, so they are set here. */
const HEAD = {
  Prices: ['Product', 'Screen', 'Battery', 'our price', 'was price', 'UK shipping charged', 'customer pays', 'supplier cost USD', 'supplier cost', 'fee', 'rebate', 'we receive', 'profit', 'margin', 'reserve held', 'cash at sale', 'price for target profit', 'raise needed', 'where the cost is from'],
  costs: ['date', 'product', 'spec', 'cost USD', 'cost in pounds with the Alibaba fee', 'ships from', 'notes'],
  Orders: ['store', 'order', 'customer', 'products', 'status', 'customer paid', 'after fees', 'fees', 'refund', 'supplier cost', 'profit', 'margin', 'to save', 'sheet1 profit', 'notes'],
  Summary: ['store', 'orders', 'customers paid', 'fees', 'supplier cost', 'profit', 'margin of orders with a known cost', 'orders with no cost yet', 'profit per order'],
};
const head = (tab) => HEAD[tab] ?? (/cost/i.test(tab) ? HEAD.costs : []);
const say = (tab, r) => r.map((v, i) => (v && v !== '-' ? `${head(tab)[i] ?? 'also'}: ${v}` : '')).filter(Boolean).join(', ');

export function profitSheet(notes, get = fetch) {
  /** The newest link that still holds: a new sheet for the new year replaces the old one. The tabs can stand in another note. */
  const id = () => notes().flatMap((n) => live(n).filter((f) => link.test(f.text))).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0]?.text.match(link)[1];
  const tabs = () => notes().map((n) => /^(?:\d{4}-\d\d-\d\d[^:]*: )?tabs:\s*(.+)$/im.exec(n.body)?.[1]).find(Boolean)?.split(/\s*,\s*/).map((t) => t.replace(/[. ]+$/, '')) ?? ['Summary', 'Prices', 'Orders'];
  async function rows(tab) {
    const key = id(); if (!key) throw new Error('No profit sheet is known yet. Ask the owner for its link once and remember it.');
    const had = cache.get(`${key}/${tab}`); if (had && Date.now() - had.at < OLD) return had.rows;
    const r = await get(`https://docs.google.com/spreadsheets/d/${key}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tab)}`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!r?.ok || !/csv/.test(r.headers.get('content-type') ?? '')) throw new Error(`The sheet does not open by its link. Read it with the Google Sheets connector: spreadsheet ${key}, tabs ${tabs().join(', ')}.`);
    const got = csv(await r.text()); cache.set(`${key}/${tab}`, { at: Date.now(), rows: got }); return got;
  }
  /** What the sheet says about some words: an order number, a product, a name. Without words the totals of each store. */
  return async function money(find = '') {
    const ws = low(find).split(' ').filter((w) => w && !/^(?:the|a|an|of|on|for|order|profit|margin|margins|what|is|our|my|how|much|cost|costs|price|and|we|make)$/.test(w));
    const sum = await rows('Summary'), out = [];
    if (!ws.length) return `${sum.slice(0, 2).map((r) => r[0]).join('. ')}\n${sum.filter((r) => /%/.test(r[6] ?? '') && r[1]).slice(0, 12).map((r) => say('Summary', r)).join('\n')}\nThe margin on the live store is what counts today, the total covers old stores too.`;
    for (const tab of tabs().filter((t) => t !== 'Summary')) {
      const all = await rows(tab), scored = all.map((r) => { const t = ` ${low(r.join(' '))} `; return { r, n: ws.filter((w) => t.includes(/^\d+$/.test(w) ? `${w} ` : ` ${w}`)).length }; }), best = Math.max(0, ...scored.map((x) => x.n));
      if (best && best >= Math.ceil(ws.length * 0.6)) out.push(`${tab}:\n${scored.filter((x) => x.n === best).slice(0, 12).map((x) => say(tab, x.r)).join('\n')}`);
    }
    return out.join('\n\n') || 'Nothing in the profit sheet fits that. Do not guess a margin: say that the cost is not in the sheet yet.';
  };
}
