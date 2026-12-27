// Not ordering: what is stopping each customer from buying, a yes or no to a discount for the ones who said
// what they can pay, and the owner's private profit margins that the sums are made with.
import { api, get, post } from '../api.js';
import { $, html, icon, setHTML, chBadge, toast, toastError, unavailable, skeletonCards, emptyState, confirmDialog, busy, plural, timeTag, refreshTimes, friendly } from '../ui.js';

const WHY = { price: 'Price', fit: 'Will it fit', delivery: 'Delivery', trust: 'Trust', timing: 'Not right now', parts: 'Needs other parts', other: 'Something else' };
const pounds = (n) => Number(n || 0).toLocaleString('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: Number(n) % 1 ? 2 : 0 });

const facts = (b) => [
  b.budget ? `Budget ${pounds(b.budget)}` : '',
  b.price ? `Price ${pounds(b.price)}${b.delivery ? ` plus ${pounds(b.delivery)} delivery` : ''}` : '',
  b.buy_when ? `Plans to order: ${b.buy_when}` : '',
].filter(Boolean);

function profitLine(b) {
  if (!b.deal) return 'They did not say how much they have. Put in the discount you want to give.';
  if (b.deal.profit === null) return 'Profit not known yet. Add your profit margins below and I work it out.';
  return `You still make ${pounds(b.deal.profit)} on this sale.`;
}

function askCard(b, noLine) {
  const id = b.conversation_id;
  return html`<article class="ucard" aria-labelledby="bk-${id}">
    <header class="ucard__head">${chBadge(b.channel)}<a class="ucard__who" href="#/inbox/${id}">${b.customer}</a><span class="ucard__wait">${timeTag(b.updated_at, 'wait')}</span></header>
    <p class="ucard__q" id="bk-${id}">${b.deal ? `Can we do ${pounds(b.deal.off)} off${b.product ? ` the ${b.product}` : ''}?` : `Can we do a discount${b.product ? ` on the ${b.product}` : ''}?`}</p>
    <p class="ucard__why"><b>Why they have not ordered:</b> ${b.detail || WHY[b.reason]}</p>
    ${facts(b).length ? html`<p class="ucard__why">${facts(b).join(' · ')}</p>` : ''}
    <p class="ucard__why"><b>${profitLine(b)}</b></p>
    <form class="stack" data-answer="${id}" novalidate>
      <div class="field"><label class="field__label" for="off-${id}">Pounds off</label>
        <input class="input" id="off-${id}" name="off" type="number" inputmode="numeric" min="1" max="500" step="1" value="${b.deal ? b.deal.off : ''}" style="max-width:140px"></div>
      <div class="wrap"><button type="submit" class="btn btn--primary">Yes, give it</button><button type="button" class="btn btn--ghost" data-action="no" data-id="${id}">No, too much</button></div>
      <p class="field__hint">Change the number if you want to offer less. Yes makes a code that works once and sends it to them. No sends: "${noLine}"</p>
    </form>
  </article>`;
}

function row(b) {
  const tag = b.bought ? ['Bought', 'tag--live'] : b.answer === 'yes' ? [`You gave ${pounds(b.off)} off`, 'tag--live'] : b.answer === 'no' ? ['You said no', ''] : b.answer === 'loss' ? ['Too low, we would lose money', ''] : b.answer === 'kit' ? ['No codes on kits', ''] : null;
  return html`<li><a class="conv" href="#/inbox/${b.conversation_id}">${chBadge(b.channel, true)}
    <span class="conv__main">
      <span class="conv__top"><b class="truncate">${b.customer}</b><span class="meta">${timeTag(b.updated_at, 'short')}</span></span>
      <span class="wrap"><span class="tag tag--wait">${WHY[b.reason] || WHY.other}</span>${tag ? html`<span class="tag ${tag[1]}">${tag[0]}</span>` : ''}${b.product ? html`<span class="meta truncate">${b.product}</span>` : ''}</span>
      <span>${b.detail}</span>
      ${facts(b).length ? html`<span class="meta">${facts(b).join(' · ')}</span>` : ''}
    </span></a></li>`;
}

function marginsCard(list) {
  return html`<section class="card stack" aria-labelledby="mg-h">
    <div><h2 class="eyebrow" id="mg-h">Your profit margins</h2><p class="meta">Private. Only used here to work out what a discount leaves you. The agent never sees it when it talks to customers. A discount that loses money is never shown to you, the customer is told it is our best price.</p></div>
    <label class="drop" id="mg-drop">${icon('i-upload', 'drop__icon')}<span class="drop__title">Add your profit margins</span><span class="drop__hint">One or more files: spreadsheet, PDF, Word or text, up to 10 MB each.</span>
      <input class="sr-only" type="file" id="mg-file" multiple accept=".pdf,.txt,.md,.csv,.docx,.xlsx,.xls,text/*,application/pdf"></label>
    <p class="meta" id="mg-say" aria-live="polite"></p>
    <details><summary>Or paste them</summary><form class="stack form" id="mg-paste" novalidate><label class="field__label" for="mg-text">Product and what it costs you, one per line</label><textarea class="input" id="mg-text" rows="5"></textarea><div class="wrap"><button type="submit" class="btn">Read it</button></div></form></details>
    ${list.length ? html`<details><summary>What I read (${plural(list.length, 'line')}). Please check it</summary><div class="tablewrap"><table class="table"><thead><tr><th scope="col">Product</th><th scope="col" class="r">Price</th><th scope="col" class="r">Costs you</th><th scope="col" class="r">Profit</th></tr></thead>
      <tbody>${list.map((m) => html`<tr><th scope="row">${m.product}${m.version ? html` <span class="meta">${m.version}</span>` : ''}</th><td class="r num">${m.price ? pounds(m.price) : ''}</td><td class="r num">${pounds(m.cost)}</td><td class="r num">${m.price ? pounds(m.fees ? m.price - m.cost : m.price * 0.96 - m.cost) : ''}</td></tr>`)}</tbody></table></div>
      ${list.some((m) => !m.fees) ? html`<p class="field__hint">Where your document does not count card fees I take 4% off for them.</p>` : ''}
      <div class="wrap"><button type="button" class="btn btn--ghost btn--sm" data-action="clear">Remove all margins</button></div></details>` : ''}
  </section>`;
}

export default {
  title: 'Not ordering',
  mount(view, ctx) {
    let data = null;
    setHTML(view, skeletonCards(3));

    function paint() {
      const ask = data.blockers.filter((b) => b.ask && !b.bought);
      const rest = data.blockers.filter((b) => !ask.includes(b));
      const count = Object.entries(WHY).map(([k, label]) => [label, data.blockers.filter((b) => b.reason === k).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
      setHTML(view, html`
        <section class="stack" aria-labelledby="bk-ask"><div class="sechead"><h2 class="eyebrow" id="bk-ask">Waiting for your yes or no</h2><p class="meta">They want to buy but not at this price.</p></div>
          ${ask.length ? html`<div class="ulist">${ask.map((b) => askCard(b, data.no_line))}</div>` : html`<p class="voice muted pad">Nobody is asking for a discount right now.</p>`}</section>
        <section class="card stack" aria-labelledby="bk-h">
          <div class="card__head"><div><h2 class="eyebrow" id="bk-h">What is stopping people</h2><p class="meta">Last 30 days. Tap one to open the chat.</p></div><button type="button" class="btn btn--ghost btn--sm" data-action="refresh">Refresh</button></div>
          ${count.length ? html`<p class="wrap">${count.map(([label, n]) => html`<span class="tag">${label}: ${n}</span>`)}</p>` : ''}
          ${rest.length ? html`<ul class="convs">${rest.map(row)}</ul>` : ask.length ? '' : emptyState({ title: 'Nothing yet', text: 'When a customer says why they are not ordering it shows up here.' })}
        </section>
        ${marginsCard(data.margins)}`);
      refreshTimes(view);
    }
    async function load() {
      try { data = await get('/api/blockers'); } catch (err) { if (err.name !== 'AuthError') setHTML(view, unavailable('This list', err)); return; }
      paint();
    }
    async function answer(id, body, button) {
      await busy(button, async () => {
        const send = (more) => post(`/api/blockers/${encodeURIComponent(id)}/answer`, { ...body, ...more });
        try {
          const res = await send().catch(async (err) => {
            if (err.code !== 'loses_money') throw err;
            return (await confirmDialog({ title: 'You would lose money', text: err.userMessage, confirm: 'Give it anyway', cancel: 'Go back', danger: true })) ? send({ sure: true }) : null;
          });
          if (!res) return;
          toast(res.code ? `Sending ${res.code} to them now.` : 'Told them it is our best price.');
          ctx.refreshOverview();
          await load();
        } catch (err) {
          toastError(err);
          if (err.code === 'not_open') await load();
        }
      });
    }
    async function read(send, name) {
      $('#mg-say', view).textContent = `Reading ${name}. This can take a minute.`;
      const res = await send();
      data.margins = res.margins;
    }
    async function files(list) {
      let failed = '';
      for (const file of list) {
        const form = new FormData(); form.append('file', file);
        try { await read(() => api('/api/margins', { form }), file.name); } catch (err) { failed = `${file.name}: ${friendly(err)}`; }
      }
      await load();
      $('#mg-say', view).textContent = failed || 'Done. Please check what I read below.';
    }

    view.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-action]');
      if (!b) return;
      if (b.dataset.action === 'refresh' || b.dataset.action === 'retry') busy(b, load);
      if (b.dataset.action === 'no') answer(b.dataset.id, { yes: false }, b);
      if (b.dataset.action === 'clear' && await confirmDialog({ title: 'Remove all margins?', text: 'I will not know what a discount leaves you until you add them again.', confirm: 'Remove', danger: true })) {
        try { await api('/api/margins', { method: 'DELETE' }); await load(); } catch (err) { toastError(err); }
      }
    });
    view.addEventListener('change', (e) => { if (e.target.id === 'mg-file' && e.target.files.length) files([...e.target.files]); });
    view.addEventListener('dragover', (e) => { if (e.target.closest('#mg-drop')) e.preventDefault(); });
    view.addEventListener('drop', (e) => { if (e.target.closest('#mg-drop')) { e.preventDefault(); if (e.dataTransfer.files.length) files([...e.dataTransfer.files]); } });
    view.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('[type="submit"]');
      if (e.target.dataset.answer) {
        const off = Number(e.target.elements.off.value);
        if (!Number.isInteger(off) || off < 1 || off > 500) { toast('Put in a whole number of pounds from 1 to 500.', { type: 'error' }); e.target.elements.off.focus(); return; }
        answer(e.target.dataset.answer, { yes: true, off }, btn);
      } else if (e.target.id === 'mg-paste') {
        const text = $('#mg-text', view).value.trim();
        if (text) busy(btn, async () => { try { await read(() => post('/api/margins', { text }), 'it'); await load(); } catch (err) { $('#mg-say', view).textContent = friendly(err); } });
      }
    });
    load();
    return {};
  },
};
