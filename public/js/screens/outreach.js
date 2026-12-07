// Creator outreach: the third TikTok tab finds people who post ebike videos and sends each one first
// message offering a sponsorship. One message per creator, never a follow up (src/tiktok/outreach.ts).
import { get, post, put } from '../api.js';
import { $, html, icon, setHTML, toast, toastError, unavailable, skeletonCards, segmented, switchRow, busy, num, timeTag, refreshTimes } from '../ui.js';

const MODES = [
  ['auto', 'Send by itself', 'Every creator who passes the checks gets the message. Up to your daily number.'],
  ['ask', 'Ask me first', 'Creators who pass the checks wait here. Nothing is sent until you tap Approve.'],
];
const STATUS = {
  found: ['Found', ''],
  vetted: ['Waiting for your OK', 'tag--wait'],
  approved: ['Next to message', 'tag--wait'],
  sending: ['Sending', 'tag--wait'],
  sent: ['Sent', 'tag--live'],
  pending_request: ['Sent. Waiting for them', 'tag--live'],
  replied: ['Replied', 'tag--live'],
  skipped: ['Skipped', ''],
  failed: ['Did not go', 'tag--down'],
};
const hasLink = (t) => /https?:\/\/|www\.|\.(com|co\.uk|uk)\b/i.test(t);

function stopBanner(d) {
  if (!d.stopped_reason) return '';
  return html`<div class="banner banner--down" role="alert">${icon('i-stop')}<span><b>Outreach stopped.</b> ${d.stopped_reason}. Nothing more is sent until you press Resume. Check the TikTok tab on the laptop first.
    <span class="wrap"><button type="button" class="btn btn--primary btn--sm" data-action="resume">${icon('i-play')}Resume</button></span></span></div>`;
}

function stats(t) {
  return html`<section class="grid grid--2" aria-label="Today">
    <article class="stat"><h2 class="stat__label">Found today</h2><p class="stat__value num">${num(t.found)}</p></article>
    <article class="stat"><h2 class="stat__label">Checked</h2><p class="stat__value num">${num(t.vetted)}</p></article>
    <article class="stat"><h2 class="stat__label">Messaged</h2><p class="stat__value num">${num(t.sent)}</p></article>
    <article class="stat"><h2 class="stat__label">Replied</h2><p class="stat__value num">${num(t.replied)}</p></article>
  </section>`;
}

function settingsCard(s) {
  const mode = MODES.find((m) => m[0] === s.mode) || MODES[0];
  return html`<section class="card stack" aria-labelledby="or-set-h">
    <div class="card__head"><div><h2 class="eyebrow" id="or-set-h">How it works</h2><p class="meta">A pinned TikTok tab on the laptop searches for ebike videos, checks each creator and sends your message once. Only 10am to 8pm UK time. It stops by itself on any TikTok warning.</p></div>
      ${s.enabled ? html`<button type="button" class="btn btn--ghost btn--sm" data-action="${s.paused ? 'resume' : 'pause'}">${icon(s.paused ? 'i-play' : 'i-pause')}${s.paused ? 'Resume' : 'Pause'}</button>` : ''}</div>
    <form class="stack form" id="or-set" novalidate>
      ${switchRow({ name: 'enabled', checked: s.enabled, label: 'Creator outreach on', hint: s.enabled ? (s.paused ? 'Paused. Nothing is sent.' : 'Runs day and night on the laptop that answers TikTok. Its tab stays open and comes back within a minute if you close it. When the messages for the day are sent it rests until midnight UK time. It only messages people who ride an ebike. Never a Surron, a Talaria, a dirt bike or a scooter, and never a shop or a company.') : 'Off. Nothing is searched or sent.' })}
      ${segmented({ legend: 'Who gets the message', name: 'mode', value: s.mode, options: MODES.map(([v, t]) => [v, t]) })}
      <p class="field__hint" id="or-mode-say">${mode[2]}</p>
      <div class="grid grid--2">
        <div class="field"><label class="field__label" for="or-day">Messages a day</label>
          <input class="input num" id="or-day" name="per_day" type="number" min="5" max="15" inputmode="numeric" value="${s.per_day}">
          <p class="field__hint">5 to 15. Start at 5. At most 3 an hour, spaced out.</p></div>
        <div class="field"><label class="field__label" for="or-terms">Search words</label>
          <textarea class="input" id="or-terms" name="terms" rows="4">${(s.terms || []).join('\n')}</textarea>
          <p class="field__hint">One per line. Used in turn.</p></div>
      </div>
      <div class="field"><label class="field__label" for="or-msg">The message</label>
        <textarea class="input" id="or-msg" name="template" rows="6" maxlength="1500">${s.template}</textarea>
        <p class="field__hint">{name} becomes their name. Sent once to each creator, exactly as written.</p>
        <p class="field__hint" id="or-link" role="status" ${hasLink(s.template) ? '' : 'hidden'}><b>This has a link.</b> TikTok treats links in a first message as spam. Send links after they reply.</p></div>
      <div class="wrap"><button type="submit" class="btn btn--primary">${icon('i-check')}Save</button></div>
    </form>
  </section>`;
}

function row(c, ask) {
  const [label, cls] = STATUS[c.status] || STATUS.found;
  const facts = [c.nickname, c.followers != null ? `${num(c.followers)} followers` : '', c.term ? `found with "${c.term}"` : 'added by you'].filter(Boolean).join('. ');
  return html`<li class="conv">
    <span class="conv__main">
      <span class="conv__top"><a class="truncate" href="https://www.tiktok.com/@${c.handle}" target="_blank" rel="noopener"><b>@${c.handle}</b></a><span class="meta">${timeTag(c.updated_at, 'short')}</span></span>
      <span class="wrap"><span class="tag ${cls}">${label}</span>${c.reason ? html`<span class="meta">${c.reason}</span>` : ''}</span>
      <span class="meta truncate">${facts}</span>
      ${ask && c.status === 'vetted' ? html`<span class="wrap"><button type="button" class="btn btn--primary btn--sm" data-approve="${c.handle}">${icon('i-check')}Approve</button><button type="button" class="btn btn--ghost btn--sm" data-skip="${c.handle}">Skip</button></span>` : ''}
    </span>
  </li>`;
}

export default {
  title: 'Creator outreach',
  mount(view) {
    let data = null;
    let error = null;
    setHTML(view, skeletonCards(3));

    function paint() {
      if (!data) { setHTML(view, unavailable('Creator outreach', error)); return; }
      const s = data.settings;
      const list = data.creators || [];
      setHTML(view, html`
        ${stopBanner(data)}
        ${stats(data.today || {})}
        ${settingsCard(s)}
        <section class="card stack" aria-labelledby="or-list-h">
          <div class="card__head"><div><h2 class="eyebrow" id="or-list-h">Creators</h2><p class="meta">Newest first. Replies show up in the Inbox like any TikTok chat.</p></div>
            <button type="button" class="btn btn--ghost btn--sm" data-action="refresh">Refresh</button></div>
          <form class="wrap" id="or-add" novalidate><label class="sr-only" for="or-add-h">TikTok name</label><input class="input" id="or-add-h" name="handle" placeholder="@name" autocomplete="off"><button type="submit" class="btn btn--ghost">Add by hand</button></form>
          ${list.length ? html`<ul class="convs">${list.map((c) => row(c, s.mode === 'ask'))}</ul>`
            : html`<p class="voice muted pad">No creators yet. Switch it on and the laptop starts searching.</p>`}
        </section>`);
      refreshTimes(view);
    }

    async function load() {
      try { data = await get('/api/outreach'); error = null; } catch (err) { if (err.name === 'AuthError') return; error = err; }
      paint();
    }

    view.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const a = b.dataset.action;
      if (a === 'refresh' || a === 'retry') return busy(b, load);
      if (a === 'pause' || a === 'resume') {
        return busy(b, async () => {
          try { await post(`/api/outreach/${a}`); toast(a === 'pause' ? 'Paused. Nothing is sent.' : 'Running again.'); await load(); }
          catch (err) { toastError(err); }
        });
      }
      const h = b.dataset.approve || b.dataset.skip;
      if (h) {
        return busy(b, async () => {
          try { await post(`/api/outreach/creators/${encodeURIComponent(h)}/${b.dataset.approve ? 'approve' : 'skip'}`); toast(b.dataset.approve ? `@${h} gets the message next.` : `@${h} skipped.`); await load(); }
          catch (err) { toastError(err); }
        });
      }
    });
    view.addEventListener('input', (e) => {
      if (e.target.name === 'template') $('#or-link', view).hidden = !hasLink(e.target.value);
    });
    view.addEventListener('change', (e) => {
      if (e.target.name === 'mode') { const m = MODES.find((x) => x[0] === e.target.value); if (m) $('#or-mode-say', view).textContent = m[2]; }
    });
    view.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const btn = f.querySelector('[type="submit"]');
      if (f.id === 'or-add') {
        return busy(btn, async () => {
          try { const r = await post('/api/outreach/creators', { handle: f.handle.value }); toast(`@${r.handle} added. It is checked first.`); await load(); }
          catch (err) { toastError(err, 'Could not add that name.'); }
        });
      }
      if (f.id !== 'or-set') return;
      const body = {
        enabled: f.enabled.checked,
        mode: f.querySelector('[name="mode"]:checked')?.value || 'auto',
        per_day: Number(f.per_day.value),
        terms: f.terms.value.split('\n').map((t) => t.trim()).filter(Boolean),
        template: f.template.value,
      };
      return busy(btn, async () => {
        try {
          const res = await put('/api/outreach/settings', body);
          if (data) data.settings = res.settings;
          toast(body.enabled ? 'Saved. Outreach is on.' : 'Saved. Outreach is off.');
          paint();
        } catch (err) { toastError(err, 'Could not save. Check your connection and try again.'); }
      });
    });
    load();
    return {};
  },
};
