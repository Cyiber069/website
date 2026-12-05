// TikTok comments: the laptop keeps a TikTok Studio tab open and replies to real questions under the
// shop's videos. On or off, how many replies at most, today's numbers, the tab's last check, and what
// happened to each recent comment. Loaded once and on Refresh.
import { get, put } from '../api.js';
import { html, icon, setHTML, toast, toastError, unavailable, skeletonCards, segmented, switchRow, busy, num, timeTag, refreshTimes } from '../ui.js';

const SHARES = [[0.1, '10%'], [0.15, '15%'], [0.2, '20%']];
const HOURLY = [[3, '3'], [6, '6'], [10, '10']];
const DAILY = [[20, '20'], [40, '40'], [60, '60']];

const TAB = {
  ready: ['Working', 'tag--live'], off: ['Off', ''], loading: ['Page loading', 'tag--wait'], no_tab: ['Comments page not open', 'tag--wait'],
  away: ['Tab moved off the comments page', 'tag--wait'], logged_out: ['Signed out of TikTok', 'tag--down'],
  captcha: ['TikTok wants a puzzle solved', 'tag--down'], blocked: ['TikTok showed a warning', 'tag--down'], error: ['Problem on the page', 'tag--down'],
};
const STATUS = {
  posted: ['Replied', 'tag--live'], queued: ['Replying', 'tag--wait'], failed: ['Not posted', 'tag--down'],
  unclear: ['Check TikTok', 'tag--down'], skipped: ['Skipped', ''],
};
const WHY = {
  own: 'Our own comment', already_replied: 'Already answered', praise: 'Praise. No reply needed', other: 'Chit chat', spam: 'Spam',
  complaint: 'A complaint. Best answered by you', no_text: 'No words in it', none: '',
  no_result: 'Not sure it posted. Look on TikTok', no_confirmation: 'Not sure it posted. Look on TikTok',
};
const why = (c) => {
  if (c.status === 'seen') return c.needs_reply ? 'Waiting. Kept under your reply limits' : 'Sorting it';
  if (c.status === 'posted' || c.status === 'queued') return '';
  if (String(c.reason || '').startsWith('reply_')) return 'No safe answer in the knowledge. Not replied';
  return WHY[c.reason] ?? (c.status === 'failed' ? 'TikTok did not take it' : '');
};

function row(c) {
  const [label, cls] = c.status === 'seen' ? (c.needs_reply ? ['Waiting', 'tag--wait'] : ['New', '']) : STATUS[c.status] || ['Seen', ''];
  const note = why(c);
  const said = c.reply && ['posted', 'queued', 'unclear'].includes(c.status) ? `Our reply: ${c.reply}` : '';
  return html`<li class="rowline">
    <b class="truncate">@${c.handle || 'someone'}<span class="rowline__sub">${c.text}</span>${said || note ? html`<span class="rowline__sub">${[said, note].filter(Boolean).join('. ')}</span>` : ''}</b>
    <span class="tag ${cls}">${label}</span><span class="meta">${timeTag(c.seen_at, 'short')}</span>
  </li>`;
}

function statusCard(d) {
  const t = d.tab || {};
  const [label, cls] = d.settings.enabled ? TAB[t.state] || ['Not checked yet', ''] : TAB.off;
  return html`<section class="card stack" aria-labelledby="cm-tab-h">
    <div class="card__head"><div><h2 class="eyebrow" id="cm-tab-h">The comments tab</h2>
      <p class="meta">${t.at ? html`Last check ${timeTag(t.at)}` : 'The laptop has not checked yet.'}</p></div>
      <button type="button" class="btn btn--ghost btn--sm" data-action="refresh">Refresh</button></div>
    <span class="wrap"><span class="tag ${cls}">${label}</span>${t.paused ? html`<span class="tag tag--down">Resting for 24 hours</span>` : ''}</span>
    ${t.stop_reason ? html`<p class="meta">Stopped because: ${t.stop_reason}</p>` : ''}
    ${t.paused ? html`<p class="meta">Switch it off and on again once you have looked at TikTok to start now.</p>` : ''}
    ${!d.agent_on ? html`<p class="meta">The agent is off, so no replies go out.</p>` : ''}
  </section>`;
}

/** The choices, plus the saved value when it is not one of them (set another way). */
const withValue = (list, v, label) => (list.some(([x]) => x === v) ? list : [...list, [v, label]].sort((a, b) => a[0] - b[0]));

function settingsCard(s) {
  return html`<section class="card stack" aria-labelledby="cm-set-h">
    <div class="card__head"><div><h2 class="eyebrow" id="cm-set-h">Replies</h2>
      <p class="meta">Only real questions get a reply, such as where is this from, how much, or does it fit. Never chit chat, praise or spam.</p></div></div>
    <form class="stack form" id="cm-set" novalidate>
      ${switchRow({ name: 'enabled', checked: s.enabled, label: 'Reply to TikTok comments', hint: 'Keeps a TikTok Studio tab pinned on the laptop that answers TikTok. The tab opens within 5 minutes.' })}
      ${segmented({ legend: 'Reply to at most this share of comments', name: 'max_share', value: s.max_share, options: withValue(SHARES, s.max_share, `${Math.round(s.max_share * 100)}%`) })}
      ${segmented({ legend: 'Replies an hour at most', name: 'max_per_hour', value: s.max_per_hour, options: withValue(HOURLY, s.max_per_hour, String(s.max_per_hour)) })}
      ${segmented({ legend: 'Replies a day at most', name: 'max_per_day', value: s.max_per_day, options: withValue(DAILY, s.max_per_day, String(s.max_per_day)) })}
      <p class="field__hint">At least 2 minutes between replies. Counted over the last 24 hours.</p>
      <div class="wrap"><button type="submit" class="btn btn--primary">${icon('i-check')}Save</button></div>
    </form>
  </section>`;
}

export default {
  title: 'TikTok comments',
  mount(view) {
    let data = null;
    let error = null;
    setHTML(view, skeletonCards(3));

    function paint() {
      if (!data) { setHTML(view, unavailable('TikTok comments', error)); return; }
      const t = data.today || {};
      setHTML(view, html`
        ${statusCard(data)}
        <section class="grid grid--3" aria-label="Today">
          <article class="stat"><h2 class="stat__label">Comments seen today</h2><p class="stat__value num">${num(t.seen)}</p></article>
          <article class="stat"><h2 class="stat__label">Replied</h2><p class="stat__value num">${num(t.replied)}</p></article>
          <article class="stat"><h2 class="stat__label">Skipped</h2><p class="stat__value num">${num(t.skipped)}</p></article>
        </section>
        ${settingsCard(data.settings)}
        <section class="card stack" aria-labelledby="cm-list-h">
          <h2 class="eyebrow" id="cm-list-h">Recent comments</h2>
          ${data.comments?.length ? html`<ul class="rows" id="cm-list">${data.comments.map(row)}</ul>`
            : html`<p class="voice muted pad">No comments read yet. They show up here once the tab is on.</p>`}
        </section>`);
      refreshTimes(view);
    }

    async function load() {
      try { data = await get('/api/comments'); error = null; }
      catch (err) { if (err.name === 'AuthError') return; error = err; }
      paint();
    }

    view.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (b && (b.dataset.action === 'refresh' || b.dataset.action === 'retry')) busy(b, load);
    });
    view.addEventListener('submit', async (e) => {
      if (e.target.id !== 'cm-set') return;
      e.preventDefault();
      const f = e.target;
      const pick = (name) => Number(f.querySelector(`[name="${name}"]:checked`)?.value);
      const body = { enabled: f.querySelector('[name="enabled"]').checked, max_share: pick('max_share'), max_per_hour: pick('max_per_hour'), max_per_day: pick('max_per_day') };
      await busy(f.querySelector('[type="submit"]'), async () => {
        try {
          await put('/api/comments/settings', body);
          toast(body.enabled ? 'Saved. TikTok comment replies are on.' : 'Saved. TikTok comment replies are off.');
          await load();
        } catch (err) { toastError(err, 'Could not save. Check your connection and try again.'); }
      });
    });
    load();
    return {};
  },
};
