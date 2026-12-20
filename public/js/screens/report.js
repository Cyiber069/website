// Weekly report: how the week went, what went to Urgent and what to fix next. Past weeks stay in the list.
import { get } from '../api.js';
import { $, html, setHTML, chName, friendly } from '../ui.js';

const CATS = { order_status: 'Order questions', refund_return: 'Refunds and returns', complaint: 'Complaints', unknown_fact: 'Things it did not know', unknown: 'Things it did not know', technical_fault: 'Faults', product_support: 'Kit help', discount_price: 'Price and discounts', budget: 'Buyers with a budget', discount_code: 'Code requests', human_request: 'Asked for a person', safety: 'Safety', legal: 'Legal', media: 'Photos and videos', low_confidence: 'Not sure enough', other: 'Other' };
const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const span = (w) => `${day(w)} to ${day(new Date(Date.parse(`${w}T12:00:00Z`) + 6 * 864e5).toISOString().slice(0, 10))}`;
const secs = (s) => (s == null ? 'No data' : s < 90 ? `${s} sec` : `${Math.round(s / 60)} min`);

/** "up 12 from last week", coloured by whether up is good. */
function delta(now, was, goodUp = true, unit = '') {
  if (was == null || now == null) return '';
  const d = now - was;
  if (!d) return html`<span class="meta">Same as the week before</span>`;
  const good = d > 0 === goodUp;
  return html`<span class="meta" style="color:var(${good ? '--ok, #3ecf8e' : '--warn, #f5a524'})">${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)}${unit} on the week before</span>`;
}
const tile = (label, value, extra = '') => html`<div style="padding:14px 16px;border-radius:12px;background:var(--surface-1);box-shadow:inset 0 0 0 1px var(--border-strong)"><span class="eyebrow">${label}</span><b class="num" style="font-size:1.7rem;display:block;margin:.15rem 0">${value}</b>${extra}</div>`;

/** One line that sums the week up, and up to three things worth doing. Plain rules, no AI. */
function story(r, b) {
  if (!r.messages_in) return { head: 'A quiet week. No customer messages yet.', todo: [] };
  const head = r.alone_pct == null ? `${r.chats} chats this week.`
    : r.alone_pct >= 85 ? `Strong week. The agent handled ${r.alone_pct}% of ${r.chats} chats by itself.`
    : r.alone_pct >= 65 ? `Solid week. The agent handled ${r.alone_pct}% of ${r.chats} chats by itself.`
    : `The agent needed you a lot: only ${r.alone_pct}% of ${r.chats} chats went through alone.`;
  const todo = [];
  const top = r.urgent_by[0];
  if (top && top.n >= 2) todo.push(`${CATS[top.category] || top.category} sent ${top.n} chats to Urgent. Teach the agent the answer in Ask the agent and that pile shrinks.`);
  if (r.top_questions.length) todo.push('Answer the questions listed below once in Ask the agent with "learn this".');
  if (r.reminders === 0) todo.push('No checkout reminders went out. Check the Recovery screen is on and the message is approved.');
  if (r.orders === 0 && r.chats >= 10) todo.push('No orders came from chats. Read a few chats in the Inbox to see where people drop off.');
  if (b && r.avg_reply_seconds != null && b.avg_reply_seconds != null && r.avg_reply_seconds > b.avg_reply_seconds * 1.5 && r.avg_reply_seconds > 60) todo.push('Replies got slower. Check the laptops stayed on (Health screen).');
  return { head, todo: todo.slice(0, 3) };
}

export default {
  title: 'Weekly report',
  mount(view, ctx) {
    let week = (ctx?.rest || location.hash.split('/')[2] || '').match(/^\d{4}-\d{2}-\d{2}$/)?.[0] || '';
    setHTML(view, html`<section class="card"><div id="rep"><p class="muted">Loading the report</p></div></section>`);
    const box = $('#rep', view);

    async function load() {
      let res;
      try { res = await get(`/api/reports/weekly${week ? `?week=${week}` : ''}`); }
      catch (err) { if (err.name === 'AuthError') return; setHTML(box, html`<p class="muted">${friendly(err, 'The report did not load. Try again.')}</p><button type="button" class="btn btn--sm" data-week="${week}">Try again</button>`); return; }
      const r = res.report, b = res.before;
      const s = story(r, b);
      const maxCh = Math.max(1, ...r.channels.map((c) => c.n));
      setHTML(box, html`
        <div class="card__head"><div><h2 class="eyebrow">${r.week === res.this_week ? 'This week so far' : 'Week of'} ${span(r.week)}</h2><p class="voice" style="font-size:1.25rem;margin:.3rem 0 0">${s.head}</p></div></div>
        <div style="margin-top:1rem;display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
          ${tile('Chats', r.chats, delta(r.chats, b?.chats))}
          ${tile('Handled alone', r.alone_pct == null ? 'No data' : `${r.alone_pct}%`, delta(r.alone_pct, b?.alone_pct, true, ' points'))}
          ${tile('Went to Urgent', r.urgent, delta(r.urgent, b?.urgent, false))}
          ${tile('Average reply time', secs(r.avg_reply_seconds))}
          ${tile('Orders from chats', r.orders, r.revenue ? html`<span class="meta">About £${r.revenue}</span>` : delta(r.orders, b?.orders))}
          ${tile('Checkout reminders', r.reminders, html`<span class="meta">${r.recovered} came back and bought</span>`)}
        </div>
        <p class="meta" style="margin-top:.8rem">${r.messages_in} customer messages. ${r.replies} replies sent. ${r.codes} discount codes made. ${r.learned} new facts learned.${r.busiest_day ? ` Busiest day: ${r.busiest_day}.` : ''}</p>
        ${r.channels.length ? html`<div class="sechead"><h3 class="eyebrow">Where the messages came from</h3></div>${r.channels.map((c) => html`<div class="row" style="gap:.6rem;align-items:center;margin:.3rem 0"><span style="width:6rem">${chName(c.channel)}</span><span style="flex:1;height:8px;border-radius:4px;background:var(--surface-3)"><span style="display:block;height:8px;border-radius:4px;width:${Math.round((c.n / maxCh) * 100)}%;background:var(--accent, #6d5efc)"></span></span><span class="num meta">${c.n}</span></div>`)}` : ''}
        ${r.urgent_by.length ? html`<div class="sechead"><h3 class="eyebrow">Why chats went to Urgent</h3></div><ul class="list">${r.urgent_by.map((c) => html`<li>${CATS[c.category] || c.category}: <b class="num">${c.n}</b></li>`)}</ul>` : ''}
        ${r.top_questions.length ? html`<div class="sechead"><h3 class="eyebrow">Questions it could not answer</h3><p class="meta">Teach these and next week is quieter.</p></div><ul class="list">${r.top_questions.map((q) => html`<li>${q}</li>`)}</ul>` : ''}
        ${s.todo.length ? html`<div class="sechead"><h3 class="eyebrow">Do these next</h3></div><ol class="list">${s.todo.map((t) => html`<li>${t}</li>`)}</ol>` : ''}
        <div class="sechead"><h3 class="eyebrow">Every week</h3></div>
        <div class="wrap">${res.weeks.map((w) => html`<button type="button" class="chip chip--sm" data-week="${w}" aria-pressed="${String(w === r.week)}">${w === res.this_week ? 'This week' : span(w)}</button>`)}</div>`);
    }
    view.addEventListener('click', (e) => { const b = e.target.closest('[data-week]'); if (!b) return; week = b.dataset.week; history.replaceState(null, '', `#/report/${week}`); load(); });
    load();
    return {};
  },
};
