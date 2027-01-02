// Ask the agent: the owner's own chat with the agent. Type or talk a question, add screenshots or a
// video, get an answer and a reply to copy. "Email customer 21023 and tell them..." gets a full message
// written for that order: it reaches the customer only when the owner presses Send (POST /api/ask/send).
// "Make the code X" makes that discount code in Shopify (POST /api/ask, src/routes/ask.ts).
// The chat is saved by day (GET and PUT /api/ask/chat), so it is still there when the screen opens again, and
// earlier days can be read back. Reading saved chat costs no AI credit: the agent is only sent the last few turns.
import { get, post, put } from '../api.js';
import { hold } from '../jarvis.js';
import { $, html, icon, raw, setHTML, toast, friendly, confirmDialog } from '../ui.js';

const MAX_PICS = 12;
const HOUR = 3600_000;
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayName = (day) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const TRY = ['What do I say to this customer? (add a screenshot)', 'What did Jake ask and what should I tell him?', 'Read the messages with Sam on WhatsApp. Has the new kit arrived?', 'Will a 2000W fit a Trek Marlin 7?', 'Make the code JAKE20 for £20 off', 'Email customer 21023 and tell them their kit ships on Monday', 'Message order 21023 and ask for their bank details so we can send their refund'];
// One tap questions, answered from the live dashboard numbers.
const QUICK = ['What needs me right now?', 'What are people saying back?', 'How is today going?', 'Any new orders?', 'Is everything working?'];
const CHANNEL = { whatsapp: 'WhatsApp', gmail: 'email', email: 'email', tiktok: 'TikTok' };
/** What the agent looked at for an answer, in one short line. */
const looked = (u) => (u ? [u.heard ? 'the sound of your video' : '', u.order ? `order ${u.order}` : '', ...(u.chats || []).map((c) => `the chat with ${c.name} (${CHANNEL[c.channel] || c.channel})`), u.orders ? `the latest ${u.orders} orders` : '', u.said != null ? 'what customers wrote back' : '', u.shop ? 'the shop right now' : ''].filter(Boolean).join(', ') : '');

/** A picture or one video frame, shrunk to a JPEG the server takes. */
function toJpeg(source, w, h, max = 1280) {
  const k = Math.min(1, max / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
  cv.getContext('2d').drawImage(source, 0, 0, cv.width, cv.height);
  const url = cv.toDataURL('image/jpeg', 0.8);
  return { media_type: 'image/jpeg', data: url.slice(url.indexOf(',') + 1), preview: url };
}

async function fromImage(file) {
  const bmp = await createImageBitmap(file);
  return [{ ...toJpeg(bmp, bmp.width, bmp.height), label: `Screenshot or photo from the owner (${file.name.slice(0, 40)})` }];
}

// A video is read as still frames spread over the whole clip (one about every 4 seconds, 4 to 12) plus its sound (soundOf).
// shortcut: 12 frames and the first 2 minutes of sound at most, upgrade to a whole video upload if long videos matter.
async function fromVideo(file, room) {
  const v = document.createElement('video');
  v.muted = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('That video could not be opened')); });
    const n = Math.min(room, 12, Math.max(4, Math.ceil((v.duration || 0) / 4)));
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (v.duration || 1) * ((i + 0.5) / n);
      await new Promise((ok) => { v.onseeked = ok; v.currentTime = t; });
      out.push({ ...toJpeg(v, v.videoWidth, v.videoHeight, 960), label: `Frame ${i + 1} of ${n} from the owner's video, at ${Math.round(t)} seconds` });
    }
    return out;
  } finally { URL.revokeObjectURL(v.src); }
}

/** The sound of a video as a small WAV (16 kHz, one channel, the first 2 minutes) for speech to text. Null when it has none or cannot be read here. */
async function soundOf(file) {
  if (file.size > 150e6 || !window.OfflineAudioContext) return null;
  try {
    const buf = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await file.arrayBuffer());
    const n = Math.min(buf.length, buf.sampleRate * 120);
    const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
    const wav = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (at, t) => { for (let i = 0; i < t.length; i++) wav.setUint8(at + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); wav.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
    wav.setUint32(24, buf.sampleRate, true); wav.setUint32(28, buf.sampleRate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); str(36, 'data'); wav.setUint32(40, n * 2, true);
    let loud = 0;
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (const ch of chans) x += ch[i];
      x = Math.max(-1, Math.min(1, x / chans.length));
      loud = Math.max(loud, Math.abs(x));
      wav.setInt16(44 + i * 2, x * 32767, true);
    }
    if (loud < 0.01) return null; // silent: nothing to write out
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(new Blob([wav.buffer])); });
    return { data: url.slice(url.indexOf(',') + 1), seconds: Math.round(n / buf.sampleRate) };
  } catch { return null; }
}

export default {
  title: 'ACX Details',
  mount(view) {
    const chat = [];   // today: { from: 'owner' | 'agent', text, at, pics?, customer_reply?, send?, error? } or { mark: true } for a new topic
    const day = localDay();
    let days = [];     // days with a saved chat, newest first
    let old = null;    // { day, chat } while an earlier day is being read
    let loaded = false; // today's saved chat is in: until then nothing is saved over it
    const shown = () => (old ? old.chat : chat);
    let pics = [];     // waiting to be sent with the next message
    let sound = null;  // the sound of the video among them, for speech to text
    let thinking = false;
    let reading = '';  // whose WhatsApp chat the laptop is reading right now
    let alive = true;  // false once the screen is left: a question still on its way is picked up on the next visit
    const newRid = () => `${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    // The question that waits for its answer, kept on this device so it outlives the screen and the app. Six minutes at most.
    const pending = (p) => { try {
      if (p === undefined) { const x = JSON.parse(localStorage.getItem('acx_ask_pending') || 'null'); return x && Date.now() - x.at < 6 * 60_000 ? x : null; }
      if (p) localStorage.setItem('acx_ask_pending', JSON.stringify(p)); else localStorage.removeItem('acx_ask_pending');
    } catch { /* private mode: it only works while the screen is open */ } return null; };
    let rec = null;    // speech recognition while the microphone is on
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

    setHTML(view, html`<section class="card play" aria-labelledby="ask-h">
      <div class="card__head"><div><h2 class="eyebrow" id="ask-h">ACX Details</h2><p class="meta">Your own chat with the agent. It sees the shop right now, your customer chats and your latest orders. Paste a list of names, numbers and messages and it sends them one at a time. Nothing reaches a customer until you press Send. Today's chat is kept.</p></div>
        <div class="wrap"><label class="sr-only" for="ask-days">Which day to show</label><select class="input" id="ask-days" style="width:auto" hidden></select>
        <button type="button" class="btn btn--ghost btn--sm" data-action="reset" title="Keeps the chat on screen. The agent stops reading what is above.">New topic</button></div></div>
      <div class="thread play__thread" id="ask-thread" role="log" aria-live="polite" aria-label="Chat with the agent"></div>
      <div class="wrap" id="ask-quick">${QUICK.map((t) => html`<button type="button" class="chip" data-ask="${t}">${t}</button>`)}</div>
      <div class="wrap" id="ask-pics"></div>
      <form class="composer" id="ask-form" novalidate>
        <input type="file" id="ask-file" accept="image/*,video/*" multiple hidden>
        <button type="button" class="btn btn--ghost" data-action="attach" aria-label="Add a screenshot, photo or video" title="Add a screenshot, photo or video">${icon('i-upload')}</button>
        ${Speech ? html`<button type="button" class="btn btn--ghost" id="ask-mic" data-action="mic" aria-pressed="false" aria-label="Talk and it writes what you say" title="Talk and it writes what you say">${icon('i-voice')}</button>` : ''}
        <label class="sr-only" for="ask-in">Your message</label>
        <textarea class="input" id="ask-in" rows="1" placeholder="Ask anything"></textarea>
        <button class="btn btn--primary" type="submit">${icon('i-send')}<span class="composer__label">Send</span></button>
      </form>
    </section>`);
    const threadEl = $('#ask-thread', view);
    const input = $('#ask-in', view);
    // The phone keyboard makes the chat shorter: the newest message stays in view.
    new ResizeObserver(() => { if (shown().length) threadEl.scrollTop = threadEl.scrollHeight; }).observe(threadEl);

    function paint() {
      setHTML($('#ask-pics', view), html`${pics.map((p, i) => html`<button type="button" class="chip" data-drop="${i}" title="Remove"><img src="${p.preview}" alt="" width="28" height="28" style="object-fit:cover;border-radius:4px;vertical-align:middle"> Remove</button>`)}${sound && pics.length ? html`<span class="meta">Video sound added (${sound.seconds} s)</span>` : ''}`);
      const list = shown();
      const sel = $('#ask-days', view);
      const other = days.filter((x) => x !== day);
      sel.hidden = !other.length;
      setHTML(sel, html`<option value="${day}">Today</option>${other.map((x) => html`<option value="${x}" ${old?.day === x ? raw('selected') : ''}>${dayName(x)}</option>`)}`);
      $('#ask-form', view).hidden = Boolean(old);
      $('#ask-quick', view).hidden = Boolean(old);
      if (!list.length && !thinking) {
        setHTML(threadEl, html`<div class="play__empty"><p class="voice muted">Ask it anything about the shop, a customer or an order. Or drop in a screenshot of a customer chat and ask what to reply.</p>
          <div class="wrap">${TRY.map((t) => html`<button type="button" class="chip" data-try="${t}">${t}</button>`)}</div></div>`);
        return;
      }
      setHTML(threadEl, html`${list.map((m, i) => m.mark ? html`<div class="msg msg--note"><div class="bubble">New topic. The agent reads from here.</div></div>`
        : m.from === 'owner'
        ? html`<div class="msg msg--customer"><span class="msg__by">You</span><div class="bubble">${m.text || 'Sent pictures'}${m.pics ? html`<br><span class="meta">${m.pics === 1 ? '1 picture' : `${m.pics} pictures`} added</span>` : ''}${m.heard ? html`<br><span class="meta">Heard in your video: ${m.heard.length > 220 ? `${m.heard.slice(0, 220)}…` : m.heard}</span>` : ''}</div></div>`
        : m.error ? html`<div class="msg msg--note"><div class="bubble">${m.error}</div></div>`
        : html`<div class="msg msg--agent"><span class="msg__by">Agent</span><div class="bubble" style="white-space:pre-wrap">${m.text}</div>${looked(m.used) ? html`<span class="meta">Looked at: ${looked(m.used)}</span>` : ''}</div>
          ${m.send ? sendCard(m.send, i, Boolean(old)) : ''}${m.list ? listCard(m.list, i, Boolean(old)) : ''}${m.approve ? approveCard(m.approve, i, Boolean(old)) : ''}
          ${m.customer_reply ? html`<div class="msg msg--agent"><span class="msg__by">Reply to copy</span><div class="bubble" style="white-space:pre-wrap">${m.customer_reply}</div><button type="button" class="btn btn--ghost btn--sm" data-copy="${i}">${icon('i-copy')}Copy</button></div>` : ''}`)}
        ${thinking ? html`<div class="msg msg--agent"><span class="msg__by">Agent</span><div class="bubble">${reading ? html`<span class="meta">Opening the WhatsApp chat with ${reading} on the laptop and reading it. This takes up to a minute.</span> ` : ''}<span class="typing" role="img" aria-label="Thinking"><i></i><i></i><i></i></span></div></div>` : ''}`);
      threadEl.scrollTop = threadEl.scrollHeight;
    }

    // The checkout reminder waiting for the owner's yes: the words, who gets it, one press. Nothing is approved without that press.
    function approveCard(a, i, readOnly) {
      if (a.state === 'done') return html`<div class="msg msg--note"><div class="bubble">Approved. The reminders go out at the next nightly run, to the people the Recovery screen lists. Change or stop it any time on More, then Recovery.</div></div>`;
      if (readOnly) return '';
      return html`<div class="msg msg--agent msg--wide"><span class="msg__by">Checkout reminder · not approved yet</span>
        <label class="sr-only" for="ask-apr-${i}">Reminder message</label><textarea class="input" id="ask-apr-${i}" data-approve-text="${i}" rows="5" maxlength="1000">${a.text}</textarea>
        <span class="meta">Goes by WhatsApp to people who left a checkout in the last ${Math.round((a.hours || 48) / 24)} days, up to ${a.cap || 10} a night, two minutes apart. The name, the product and its shop link are filled in for each person. Change the words here if you like.</span>
        <div class="wrap"><button type="button" class="btn btn--primary btn--sm" data-approve="${i}" ${a.state === 'saving' ? raw('disabled') : ''}>Approve and start</button></div></div>`;
    }
    async function approveReminder(i) {
      const a = chat[i]?.approve;
      if (!a || a.state) return;
      const text = (view.querySelector(`[data-approve-text="${i}"]`)?.value || a.text).trim();
      if (!(await confirmDialog({ title: 'Message everyone who left a number?', text: 'Cold WhatsApp messages can get your number restricted, and UK marketing rules apply to you. You can change who gets it on the Recovery screen at any time.', confirm: 'Yes, approve', cancel: 'Go back' }))) return;
      a.state = 'saving'; a.text = text; paint();
      try {
        const res = await put('/api/recovery/template', { text, approved: true, consent_mode: 'all' });
        a.state = 'done';
        if (res.blocked_by) toast(`Approved. It still waits because ${res.blocked_by}.`);
      } catch (err) {
        if (err.name === 'AuthError') return;
        a.state = ''; toast(friendly(err, 'Not approved. Try again.'));
      }
      paint(); save();
    }
    // A message the agent wrote for one order. The owner can change the words, then sends it or drops it.
    function sendCard(d, i, readOnly) {
      const inChat = Boolean(d.conversation || d.read);   // a reply into a customer's chat, not a message about an order
      const how = inChat ? (CHANNEL[d.channel] || d.channel) : d.channel === 'whatsapp' ? 'WhatsApp' : 'Email';
      const what = inChat ? `Message to ${d.name}` : `Message for order ${d.order}`;
      if (d.state === 'sent') return html`<div class="msg msg--note"><div class="bubble">Sent to the laptop. ${inChat ? `The message to ${d.name} on ${how}` : `${how} to ${d.to[d.channel]} for order ${d.order}`} goes out in a moment${d.read ? '' : ' and then shows in the Inbox'}.</div></div>`;
      if (d.state === 'dropped') return html`<div class="msg msg--note"><div class="bubble">Not sent.</div></div>`;
      if (readOnly) return html`<div class="msg msg--agent"><span class="msg__by">${what} · not sent</span><div class="bubble" style="white-space:pre-wrap">${d.message}</div></div>`;
      return html`<div class="msg msg--agent msg--wide"><span class="msg__by">${what} · ${inChat ? `in their ${how} chat` : `${how} to ${d.to[d.channel]}`}</span>
        ${d.channel === 'email' ? html`<label class="sr-only" for="ask-sub-${i}">Subject</label><input class="input" id="ask-sub-${i}" data-send-subject="${i}" value="${d.subject}" maxlength="150">` : ''}
        <label class="sr-only" for="ask-msg-${i}">Message</label><textarea class="input" id="ask-msg-${i}" data-send-text="${i}" rows="12" maxlength="3000">${d.message}</textarea>
        <div class="wrap"><button type="button" class="btn btn--primary btn--sm" data-send="${i}" ${d.state === 'sending' ? raw('disabled') : ''}>${icon('i-send')}${inChat ? `Send to ${d.name}` : 'Send to customer'}</button>
        ${!inChat && d.to.email && d.to.whatsapp ? html`<button type="button" class="btn btn--ghost btn--sm" data-send-swap="${i}">Use ${d.channel === 'email' ? 'WhatsApp' : 'email'}</button>` : ''}
        <button type="button" class="btn btn--ghost btn--sm" data-send-drop="${i}">Do not send</button></div></div>`;
    }
    // A send list: the people the owner pasted, each with their message. One press, then they go out one at a time from the laptop.
    const LIVE = ['waiting', 'sending'];
    const when = (ts) => new Date(ts).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    const rowState = (s, r) => !s || s.state === 'new' ? (/^These exact words/.test(r?.flag || '') ? 'Not sent again' : 'Left out. You did not tick this one') : s.state === 'sent' ? 'Sent' : s.state === 'sending' ? 'Sending now' : s.state === 'stopped' ? 'Stopped, not sent'
      : s.state === 'waiting' ? `${s.at - Date.now() < 90_000 ? 'Next up' : `Waiting, goes about ${when(s.at)}`}${s.why ? `. ${s.why}` : ''}` : `Not sent. ${s.why}`;
    function listCard(l, i, readOnly) {
      const who = (r) => `${r.name || 'No name'} · ${r.phone || r.email || 'no number'}`;
      if (l.state === 'dropped') return html`<div class="msg msg--note"><div class="bubble">List not sent.</div></div>`;
      if (l.state === 'started') {
        const st = l.states || [];
        const sent = st.filter((s) => s.state === 'sent').length; const live = st.filter((s) => LIVE.includes(s.state)).length; const total = st.filter((s) => s.state !== 'new').length;
        return html`<div class="msg msg--agent msg--wide"><span class="msg__by">Send list · ${sent} of ${total} sent</span>
          <div class="bubble">${l.rows.map((r, j) => html`<div style="margin-bottom:10px"><strong>${who(r)}</strong><br><span class="meta">${rowState(st[j], r)}${r.flag ? ` · ${r.flag}` : ''}</span></div>`)}
          ${live ? html`<p class="meta">${l.hold || 'They go out one at a time from the laptop, two minutes apart. Keep it on with WhatsApp open.'}</p>` : ''}</div>
          ${live && !readOnly ? html`<div class="wrap"><button type="button" class="btn btn--ghost btn--sm" data-list-stop="${i}">Stop the rest</button></div>` : ''}</div>`;
      }
      if (readOnly) return html`<div class="msg msg--note"><div class="bubble">A send list of ${l.rows.length}. Not sent.</div></div>`;
      const n = l.rows.filter((r) => r.pick && r.message.trim()).length;
      return html`<div class="msg msg--agent msg--wide"><span class="msg__by">Send list · ${l.rows.length} ${l.rows.length === 1 ? 'person' : 'people'}</span>
        ${l.rows.map((r, j) => { const off = r.blocked || Boolean(r.problem) || !(r.phone || r.email); return html`<div class="bubble" style="display:grid;gap:6px">
          <label><input type="checkbox" data-list-pick="${i}:${j}" ${r.pick && !off ? raw('checked') : ''} ${off ? raw('disabled') : ''}> <strong>${who(r)}</strong> <span class="meta">${r.email && !r.phone ? 'email' : 'WhatsApp'}</span></label>
          ${r.problem || r.flag || r.note || r.info ? html`<span class="meta">${[r.problem, r.flag, r.note ? `Your note: ${r.note}. Tick to send anyway.` : '', r.info || ''].filter(Boolean).join(' · ')}</span>` : ''}
          ${r.email && !r.phone ? html`<label class="sr-only" for="ask-ls-${i}-${j}">Subject</label><input class="input" id="ask-ls-${i}-${j}" data-list-sub="${i}:${j}" value="${r.subject || 'A quick message from ACX Ebikes'}" maxlength="150">` : ''}
          <label class="sr-only" for="ask-lt-${i}-${j}">Message to ${r.name || 'this person'}</label><textarea class="input" id="ask-lt-${i}-${j}" data-list-text="${i}:${j}" rows="${Math.min(12, Math.max(3, Math.ceil(r.message.length / 30) + 1))}" maxlength="3000" placeholder="No message yet. Type it here.">${r.message}</textarea></div>`; })}
        <span class="meta">They start as soon as you press Send, two minutes apart.</span>
        <div class="wrap"><button type="button" class="btn btn--primary btn--sm" data-list-send="${i}" ${l.state === 'sending' || !n ? raw('disabled') : ''}>${icon('i-send')}Send ${n}, one at a time</button>
        <button type="button" class="btn btn--ghost btn--sm" data-list-drop="${i}">Do not send</button></div></div>`;
    }
    async function sendList(i) {
      const l = chat[i]?.list;
      if (!l || l.state) return;
      const items = l.rows.map((r, j) => ({ i: j, message: r.message, subject: r.subject || '', pick: r.pick })).filter((x) => x.pick && x.message.trim()).map(({ pick, ...x }) => x);
      if (!items.length) return;
      l.state = 'sending'; paint();
      try {
        const res = await post('/api/ask/send-list', { list: l.id, items });
        l.state = 'started'; l.states = res.states || []; l.hold = res.hold || '';
        (res.rows || []).forEach((x, j) => { if (x.flag) l.rows[j].flag = x.flag; });
        toast(res.queued === items.length ? `${res.queued} lined up. They go out one at a time.` : `${res.queued} lined up. The rest already had these exact words.`);
      } catch (err) {
        if (err.name === 'AuthError') return;
        l.state = ''; toast(friendly(err, 'Not sent. Try again.'));
      }
      paint(); save();
    }
    // While a list is on its way the card follows it. Only lists with a message due soon are asked about.
    async function followLists(all) {
      let changed = false;
      for (const m of chat) {
        const l = m.list;
        if (!l || l.state !== 'started' || !(l.states || []).some((s) => LIVE.includes(s.state) && (all || s.state === 'sending' || s.at - Date.now() < 5 * 60_000))) continue;
        const res = await get(`/api/ask/list/${l.id}`).catch(() => null);
        if (res?.states?.length && (JSON.stringify(res.states) !== JSON.stringify(l.states) || (res.hold || '') !== (l.hold || ''))) { l.states = res.states; l.hold = res.hold || ''; changed = true; }
      }
      if (changed && !old) { paint(); save(); }
    }
    const following = setInterval(() => followLists(false), 10_000);
    const inChatName = (d) => (d.name ? ` to ${d.name}` : ' to the customer');
    async function sendDraft(i) {
      const d = chat[i]?.send;
      if (!d || d.state || !d.message.trim()) return;
      d.state = 'sending'; paint();
      try {
        const res = d.read ? await post('/api/ask/send-read', { read: d.read, message: d.message }) : d.conversation ? await post(`/api/conversations/${d.conversation}/send`, { text: d.message }) : await post('/api/ask/send', { order: d.order, channel: d.channel, subject: d.subject, message: d.message });
        d.state = 'sent';
        toast(res.queued || res.outbox_id ? `On its way${inChatName(d)}.` : 'That message was already sent.');
      } catch (err) {
        if (err.name === 'AuthError') return;
        d.state = ''; toast(friendly(err, 'Not sent. Try again.'));
      }
      paint(); save();
    }

    async function addFiles(files) {
      for (const f of files) {
        const room = MAX_PICS - pics.length;
        if (room <= 0) { toast(`Up to ${MAX_PICS} pictures a message.`); break; }
        try {
          if (f.type.startsWith('video/')) { toast('Reading the video...'); pics.push(...await fromVideo(f, room)); sound = await soundOf(f) || sound; }
          else if (f.type.startsWith('image/')) pics.push(...await fromImage(f));
          else toast('Only pictures and videos can be added.');
        } catch (err) { toast(err?.message || 'That file could not be read.'); }
      }
      paint();
    }

    // Saved after every change. A failed save only means this part is not there next time.
    function save() {
      if (!loaded) return;
      const keep = chat.filter((m) => !m.error).map((m) => (m.send?.state === 'sending' ? { ...m, send: { ...m.send, state: '' } } : m.list?.state === 'sending' ? { ...m, list: { ...m.list, state: '' } } : m));
      put('/api/ask/chat', { day, chat: keep }).then(() => { if (keep.length && !days.includes(day)) days.unshift(day); }).catch(() => {});
    }
    // What the agent is sent, to keep each question cheap: only what is below the last "New topic", at most the
    // 6 turns before the new one, or the last 2 after an hour away. The rest stays on screen and costs nothing.
    function forAgent() {
      const turns = chat.slice(chat.findLastIndex((m) => m.mark) + 1).filter((m) => !m.error);
      const mine = turns.pop();
      const away = turns.length && mine.at - (turns[turns.length - 1].at || 0) > HOUR;
      const text = (m) => (m.from === 'agent' && m.send ? `${m.text}\n\nMessage drafted for ${m.send.conversation || m.send.read ? m.send.name : `order ${m.send.order}`} (${m.send.state === 'sent' ? 'sent' : 'not sent yet'}): ${m.send.message}` : m.from === 'agent' && m.list ? `${m.text}\n\nA send list of ${m.list.rows.length} people was shown to the owner (${m.list.state === 'started' ? `they pressed Send. Right now: ${m.list.rows.map((r, j) => `${r.name || r.phone || r.email} ${({ sent: 'sent', sending: 'sending now', waiting: 'waiting its turn', failed: 'NOT sent', stopped: 'stopped', new: 'left out' })[m.list.states?.[j]?.state] || 'waiting'}${m.list.states?.[j]?.why ? ` (${m.list.states[j].why})` : ''}`).join(', ')}${m.list.hold ? `. ${m.list.hold}` : ''}` : m.list.state === 'dropped' ? 'they chose not to send it' : 'not sent yet, it waits for their press'}).` : m.from === 'agent' && m.customer_reply ? `${m.text}\n\nReply to copy: ${m.customer_reply}` : m.heard ? `${m.text}\n\nSaid in the video I added: ${m.heard}` : m.text);
      return [...turns.slice(away ? -2 : -6), mine].map((m) => ({ from: m.from, text: text(m) }));
    }
    /** Wait for the laptop: it picks the job up within about 20 seconds. The server says when it took too long. */
    async function laptopRead(id) {
      for (const end = Date.now() + 150_000; Date.now() < end;) {
        await new Promise((ok) => setTimeout(ok, 2000));
        const got = await get(`/api/ask/read/${id}`).catch((err) => { if (err.name === 'AuthError') throw err; return null; });
        if (got && got.state !== 'waiting') return got;
      }
      return { state: 'failed', error: 'I could not reach the dashboard to see what the laptop read. Ask me again.' };
    }
    async function send(text) {
      if (thinking || old || (!text && !pics.length)) return;
      stopMic(true);
      const images = pics.map(({ preview, ...p }) => p);
      const mine = { from: 'owner', text, pics: pics.length, at: Date.now() };
      const snd = pics.length ? sound : null;
      chat.push(mine);
      pics = []; sound = null;
      // What the laptop read earlier in this topic goes along, so "now message him" knows who and what.
      const readBefore = chat.slice(chat.findLastIndex((m) => m.mark) + 1).findLast((m) => m.read)?.read;
      const question = { messages: forAgent(), images, can_read: true, ...(readBefore ? { read: readBefore } : {}), ...(snd ? { sound: snd } : {}) };
      const p = { rid: newRid(), stage: 'ask', at: Date.now(), question: { ...question, images: [], sound: undefined } };
      pending(p);
      save(); // the question is kept at once: leaving the screen before the answer no longer loses it
      await carry(p, question);
    }
    /** One question under its id. When the connection drops (the phone closed the app), the answer the server kept is picked up. */
    async function askOnce(question, rid) {
      try { return await post(`/api/ask?rid=${rid}`, question); } catch (err) {
        if (err.name === 'AuthError' || (err.status >= 400 && err.status < 500)) throw err;
        return kept(rid);
      }
    }
    async function kept(rid) {
      for (const end = Date.now() + 90_000; alive && Date.now() < end;) {
        const got = await get(`/api/ask/answer/${rid}`).catch((err) => { if (err.name === 'AuthError') throw err; return null; });
        if (got?.state === 'done') return got.body;
        if (got?.state === 'failed') throw Object.assign(new Error(got.error), { plain: got.error });
        await new Promise((ok) => setTimeout(ok, 2500));
      }
      throw Object.assign(new Error('no answer'), { plain: 'The answer did not come through. Ask me again.' });
    }
    /**
     * Carry a question to its answer. fresh: the question to ask now. Without it this is a question from before the
     * owner left the screen or the app: it is picked up where it was (p.stage), and nothing is asked twice.
     */
    async function carry(p, fresh) {
      thinking = true; paint();
      try {
        let res = null; let read = null;
        if (p.stage === 'ask') {
          res = fresh ? await askOnce(fresh, p.rid) : await kept(p.rid);
          if (!alive) return; // the screen was left: the next visit picks the answer up
          if (res.reading) { p = { ...p, stage: 'read', readId: res.reading.id, name: res.reading.name, rid: newRid() }; pending(p); }
        }
        if (p.stage === 'read') {
          reading = p.name; paint();
          const got = await laptopRead(p.readId);
          if (!alive) return;
          if (got.state !== 'done') throw Object.assign(new Error(got.error), { plain: got.error });
          p = { ...p, stage: 'ask2' }; pending(p);
          res = await askOnce({ ...(fresh || p.question), read: p.readId, just_read: true }, p.rid);
        } else if (p.stage === 'ask2') res = await kept(p.rid);
        if (!alive) return;
        if (p.readId) read = p.readId;
        const mine = chat.findLast((m) => m.from === 'owner');
        if (res.heard && mine) mine.heard = res.heard;
        chat.push({ from: 'agent', text: res.reply || '', customer_reply: res.customer_reply || '', send: res.send || null, approve: res.approve || null, list: res.list ? { id: res.list.id, rows: res.list.rows.map((r) => ({ ...r, pick: !r.blocked && !r.problem && !r.note && Boolean(r.message) })) } : null, used: res.used || null, ...(read ? { read } : {}), at: Date.now() });
        if (res.learned) toast('Saved to Knowledge.');
        if (res.made?.ok) toast(`Code ${res.made.code} is live in Shopify.`);
      } catch (err) {
        if (err.name === 'AuthError' || !alive) return;
        chat.push(err.plain ? { from: 'agent', text: err.plain, at: Date.now() } : { from: 'agent', error: friendly(err, 'The agent did not answer. Try again.') });
      }
      pending(null); thinking = false; reading = ''; paint(); save();
    }
    async function showDay(which) {
      if (which === day) { old = null; return paint(); }
      try { const res = await get(`/api/ask/chat?day=${which}`); old = { day: which, chat: res.chat || [] }; } catch (err) { if (err.name !== 'AuthError') toast(friendly(err, 'That day could not be opened.')); }
      paint();
    }

    // Talk and it writes: the browser's own speech to text, shown in the box as you speak. Nothing is sent until you press Send.
    // drop: throw away what is still being heard (after Send or Start again), so old words never come back.
    function stopMic(drop) {
      if (!rec) return;
      if (drop === true) { rec.onresult = null; rec.heard = false; }
      try { if (drop === true) rec.abort(); else rec.stop(); } catch { /* already stopped */ }
    }
    const spaced = (t) => (t ? t.replace(/\s*$/, ' ') : '');
    function toggleMic() {
      const btn = $('#ask-mic', view);
      if (rec) return stopMic();
      const r = rec = new Speech();
      r.base = spaced(input.value); r.from = 0; r.seen = 0; r.heard = false;
      r.lang = 'en-GB'; r.continuous = true; r.interimResults = true;
      r.onresult = (e) => {
        r.seen = e.results.length;
        const said = Array.from(e.results).slice(r.from).map((x) => x[0].transcript).join('');
        if (said.trim()) r.heard = true;
        input.value = r.base + said; input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Allow the microphone for this page to talk to the agent.'); };
      r.onend = () => { if (rec === r) rec = null; hold(false); btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('btn--primary'); if (r.heard) tidy(); };
      btn.setAttribute('aria-pressed', 'true'); btn.classList.add('btn--primary');
      hold(true);
      r.start();
    }
    // The owner changed the box by hand while the mic is on: keep what they left, forget what was heard before.
    function edited() { if (rec) { rec.base = spaced(input.value); rec.from = rec.seen; } }
    // When the mic goes off the agent fixes misheard words. Skipped if the box changed while it was thinking.
    async function tidy() {
      const before = input.value;
      if (before.trim().split(/\s+/).length < 3) return;
      try {
        const res = await post('/api/ask/tidy', { text: before });
        if (res.text && input.value === before) { input.value = res.text; input.dispatchEvent(new Event('input', { bubbles: true })); }
      } catch { /* the words stay as heard */ }
    }

    view.addEventListener('input', (e) => {
      // Words the owner changes in a drafted message are kept through a repaint.
      if (e.target.dataset.sendText) chat[Number(e.target.dataset.sendText)].send.message = e.target.value;
      if (e.target.dataset.sendSubject) chat[Number(e.target.dataset.sendSubject)].send.subject = e.target.value;
      const row = (key) => { const [a, b] = (key || '').split(':').map(Number); return chat[a]?.list?.rows[b]; };
      if (e.target.dataset.listText) row(e.target.dataset.listText).message = e.target.value;
      if (e.target.dataset.listSub) row(e.target.dataset.listSub).subject = e.target.value;
      if (e.target === input) { if (e.isTrusted) edited(); input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight + 2) + 'px'; } });
    // On a phone Enter is a new line: lists are typed and pasted there, and the arrow sends.
    view.addEventListener('keydown', (e) => { if (e.target === input && e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); $('#ask-form', view).requestSubmit(); } });
    view.addEventListener('paste', (e) => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); addFiles(files); } });
    view.addEventListener('change', (e) => {
      if (e.target.id === 'ask-file') { addFiles([...e.target.files]); e.target.value = ''; }
      else if (e.target.id === 'ask-days') showDay(e.target.value);
      else if (e.target.dataset.sendText || e.target.dataset.sendSubject || e.target.dataset.listSub) save();
      else if (e.target.dataset.listText) { save(); paint(); }
      else if (e.target.dataset.listPick) { const [a, b] = e.target.dataset.listPick.split(':').map(Number); chat[a].list.rows[b].pick = e.target.checked; paint(); save(); }
    });
    view.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value.trim(); stopMic(true); input.value = ''; input.style.height = 'auto'; send(t); });
    view.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.action === 'attach') $('#ask-file', view).click();
      else if (b.dataset.action === 'mic') toggleMic();
      else if (b.dataset.action === 'reset') { stopMic(true); pics = []; sound = null; old = null; if (chat.length && !chat[chat.length - 1].mark) { chat.push({ mark: true, at: Date.now() }); save(); } paint(); input.focus(); }
      else if (b.dataset.ask) send(b.dataset.ask);
      else if (b.dataset.try) { input.value = b.dataset.try.replace(/ \(add a screenshot\)$/, ''); input.focus(); }
      else if (b.dataset.drop) { pics.splice(Number(b.dataset.drop), 1); paint(); }
      else if (b.dataset.send) sendDraft(Number(b.dataset.send));
      else if (b.dataset.approve) approveReminder(Number(b.dataset.approve));
      else if (b.dataset.listSend) sendList(Number(b.dataset.listSend));
      else if (b.dataset.listDrop) { chat[Number(b.dataset.listDrop)].list.state = 'dropped'; paint(); save(); }
      else if (b.dataset.listStop) { const l = chat[Number(b.dataset.listStop)].list; try { const res = await post(`/api/ask/list/${l.id}/stop`, {}); l.states = res.states || l.states; l.hold = res.hold || ''; toast(res.stopped ? `Stopped ${res.stopped}. What already went out stays sent.` : 'Nothing was left to stop.'); } catch (err) { if (err.name !== 'AuthError') toast(friendly(err, 'Could not stop it. Try again.')); } paint(); save(); }
      else if (b.dataset.sendDrop) { chat[Number(b.dataset.sendDrop)].send.state = 'dropped'; paint(); save(); }
      else if (b.dataset.sendSwap) { const x = chat[Number(b.dataset.sendSwap)].send; x.channel = x.channel === 'email' ? 'whatsapp' : 'email'; paint(); save(); }
      else if (b.dataset.copy) { try { await navigator.clipboard.writeText(shown()[Number(b.dataset.copy)].customer_reply); toast('Copied.'); } catch { toast('Could not copy. Select the text and copy it by hand.'); } }
    });
    paint();
    // Today's chat as it was left, on any device. It goes above anything typed while it loaded.
    get(`/api/ask/chat?day=${day}`).then((res) => { days = res.days || []; chat.unshift(...(res.chat || [])); loaded = true; paint(); followLists(true);
      // A question asked before the screen or the app was left: its answer is picked up now.
      const p = pending(); if (p && !thinking && chat.findLast((m) => !m.mark)?.from === 'owner') carry(p, null); else if (p && !thinking) pending(null);
    }).catch(() => {});
    return { destroy: () => { alive = false; stopMic(true); clearInterval(following); } };
  },
};
