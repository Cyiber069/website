// Ask the agent: the owner's own chat with the agent. Type or talk a question, add screenshots or a
// video, get an answer and a reply to copy. "Email customer 21023 and tell them..." gets a full message
// written for that order: it reaches the customer only when the owner presses Send (POST /api/ask/send).
// "Make the code X" makes that discount code in Shopify (POST /api/ask, src/routes/ask.ts).
import { post } from '../api.js';
import { $, html, icon, raw, setHTML, toast, friendly } from '../ui.js';

const MAX_PICS = 6;
const TRY = ['What do I say to this customer? (add a screenshot)', 'Will a 2000W fit a Trek Marlin 7?', 'Make the code JAKE20 for £20 off', 'Email customer 21023 and tell them their kit ships on Monday'];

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

// shortcut: a video is read as up to 4 still frames with no sound. Upgrade to a real video upload if the agent misses what is said in videos.
async function fromVideo(file, room) {
  const v = document.createElement('video');
  v.muted = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('That video could not be opened')); });
    const n = Math.min(4, room);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (v.duration || 1) * ((i + 0.5) / n);
      await new Promise((ok) => { v.onseeked = ok; v.currentTime = t; });
      out.push({ ...toJpeg(v, v.videoWidth, v.videoHeight, 960), label: `Frame ${i + 1} of ${n} from the owner's video, at ${Math.round(t)} seconds` });
    }
    return out;
  } finally { URL.revokeObjectURL(v.src); }
}

export default {
  title: 'Ask the agent',
  mount(view) {
    const chat = [];   // { from: 'owner' | 'agent', text, pics?, customer_reply?, error? }
    let pics = [];     // waiting to be sent with the next message
    let thinking = false;
    let rec = null;    // speech recognition while the microphone is on
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

    setHTML(view, html`<section class="card play" aria-labelledby="ask-h">
      <div class="card__head"><div><h2 class="eyebrow" id="ask-h">Ask the agent</h2><p class="meta">Your own chat with the agent. Add a screenshot and ask what to reply, tell it to make a discount code, or tell it to message a customer by their order number. Nothing reaches a customer until you press Send.</p></div>
        <button type="button" class="btn btn--ghost btn--sm" data-action="reset">Start again</button></div>
      <div class="thread play__thread" id="ask-thread" role="log" aria-live="polite" aria-label="Chat with the agent"></div>
      <div class="wrap" id="ask-pics"></div>
      <form class="composer" id="ask-form" novalidate>
        <input type="file" id="ask-file" accept="image/*,video/*" multiple hidden>
        <button type="button" class="btn btn--ghost" data-action="attach" aria-label="Add a screenshot, photo or video" title="Add a screenshot, photo or video">${icon('i-upload')}</button>
        ${Speech ? html`<button type="button" class="btn btn--ghost" id="ask-mic" data-action="mic" aria-pressed="false" aria-label="Talk and it writes what you say" title="Talk and it writes what you say">${icon('i-voice')}</button>` : ''}
        <label class="sr-only" for="ask-in">Your message</label>
        <textarea class="input" id="ask-in" rows="1" placeholder="Ask anything, or paste a screenshot"></textarea>
        <button class="btn btn--primary" type="submit">${icon('i-send')}<span class="composer__label">Send</span></button>
      </form>
    </section>`);
    const threadEl = $('#ask-thread', view);
    const input = $('#ask-in', view);

    function paint() {
      setHTML($('#ask-pics', view), html`${pics.map((p, i) => html`<button type="button" class="chip" data-drop="${i}" title="Remove"><img src="${p.preview}" alt="" width="28" height="28" style="object-fit:cover;border-radius:4px;vertical-align:middle"> Remove</button>`)}`);
      if (!chat.length && !thinking) {
        setHTML(threadEl, html`<div class="play__empty"><p class="voice muted">Ask it anything about the shop, or drop in a screenshot of a customer chat and ask what to reply.</p>
          <div class="wrap">${TRY.map((t) => html`<button type="button" class="chip" data-try="${t}">${t}</button>`)}</div></div>`);
        return;
      }
      setHTML(threadEl, html`${chat.map((m, i) => m.from === 'owner'
        ? html`<div class="msg msg--customer"><span class="msg__by">You</span><div class="bubble">${m.text || 'Sent pictures'}${m.pics ? html`<br><span class="meta">${m.pics === 1 ? '1 picture' : `${m.pics} pictures`} added</span>` : ''}</div></div>`
        : m.error ? html`<div class="msg msg--note"><div class="bubble">${m.error}</div></div>`
        : html`<div class="msg msg--agent"><span class="msg__by">Agent</span><div class="bubble" style="white-space:pre-wrap">${m.text}</div></div>
          ${m.send ? sendCard(m.send, i) : ''}
          ${m.customer_reply ? html`<div class="msg msg--agent"><span class="msg__by">Reply to copy</span><div class="bubble" style="white-space:pre-wrap">${m.customer_reply}</div><button type="button" class="btn btn--ghost btn--sm" data-copy="${i}">${icon('i-copy')}Copy</button></div>` : ''}`)}
        ${thinking ? html`<div class="msg msg--agent"><span class="msg__by">Agent</span><div class="bubble"><span class="typing" role="img" aria-label="Thinking"><i></i><i></i><i></i></span></div></div>` : ''}`);
      threadEl.scrollTop = threadEl.scrollHeight;
    }

    // A message the agent wrote for one order. The owner can change the words, then sends it or drops it.
    function sendCard(d, i) {
      const how = d.channel === 'whatsapp' ? 'WhatsApp' : 'Email';
      if (d.state === 'sent') return html`<div class="msg msg--note"><div class="bubble">Sent to the laptop. ${how} to ${d.to[d.channel]} for order ${d.order} goes out in a moment and then shows in the Inbox.</div></div>`;
      if (d.state === 'dropped') return html`<div class="msg msg--note"><div class="bubble">Not sent.</div></div>`;
      return html`<div class="msg msg--agent"><span class="msg__by">Message for order ${d.order} · ${how} to ${d.to[d.channel]}</span>
        ${d.channel === 'email' ? html`<label class="sr-only" for="ask-sub-${i}">Subject</label><input class="input" id="ask-sub-${i}" data-send-subject="${i}" value="${d.subject}" maxlength="150">` : ''}
        <label class="sr-only" for="ask-msg-${i}">Message</label><textarea class="input" id="ask-msg-${i}" data-send-text="${i}" rows="9" maxlength="3000">${d.message}</textarea>
        <div class="wrap"><button type="button" class="btn btn--primary btn--sm" data-send="${i}" ${d.state === 'sending' ? raw('disabled') : ''}>${icon('i-send')}Send to customer</button>
        ${d.to.email && d.to.whatsapp ? html`<button type="button" class="btn btn--ghost btn--sm" data-send-swap="${i}">Use ${d.channel === 'email' ? 'WhatsApp' : 'email'}</button>` : ''}
        <button type="button" class="btn btn--ghost btn--sm" data-send-drop="${i}">Do not send</button></div></div>`;
    }
    async function sendDraft(i) {
      const d = chat[i]?.send;
      if (!d || d.state || !d.message.trim()) return;
      d.state = 'sending'; paint();
      try {
        const res = await post('/api/ask/send', { order: d.order, channel: d.channel, subject: d.subject, message: d.message });
        d.state = 'sent';
        toast(res.queued ? 'On its way to the customer.' : 'That message was already sent.');
      } catch (err) {
        if (err.name === 'AuthError') return;
        d.state = ''; toast(friendly(err, 'Not sent. Try again.'));
      }
      paint();
    }

    async function addFiles(files) {
      for (const f of files) {
        const room = MAX_PICS - pics.length;
        if (room <= 0) { toast(`Up to ${MAX_PICS} pictures a message.`); break; }
        try {
          if (f.type.startsWith('video/')) pics.push(...await fromVideo(f, room));
          else if (f.type.startsWith('image/')) pics.push(...await fromImage(f));
          else toast('Only pictures and videos can be added.');
        } catch (err) { toast(err?.message || 'That file could not be read.'); }
      }
      paint();
    }

    const d = (m) => m.send;
    async function send(text) {
      if (thinking || (!text && !pics.length)) return;
      stopMic(true);
      const images = pics.map(({ preview, ...p }) => p);
      chat.push({ from: 'owner', text, pics: pics.length });
      pics = []; thinking = true; paint();
      try {
        const messages = chat.filter((m) => !m.error).map((m) => ({ from: m.from, text: m.from === 'agent' && m.send ? `${m.text}\n\nMessage drafted for order ${d(m).order} (${d(m).state === 'sent' ? 'sent' : 'not sent yet'}): ${d(m).message}` : m.from === 'agent' && m.customer_reply ? `${m.text}\n\nReply to copy: ${m.customer_reply}` : m.text }));
        const res = await post('/api/ask', { messages, images });
        chat.push({ from: 'agent', text: res.reply || '', customer_reply: res.customer_reply || '', send: res.send || null });
        if (res.learned) toast('Saved to Knowledge.');
        if (res.made?.ok) toast(`Code ${res.made.code} is live in Shopify.`);
      } catch (err) {
        if (err.name === 'AuthError') return;
        chat.push({ from: 'agent', error: friendly(err, 'The agent did not answer. Try again.') });
      }
      thinking = false; paint();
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
      r.onend = () => { if (rec === r) rec = null; btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('btn--primary'); if (r.heard) tidy(); };
      btn.setAttribute('aria-pressed', 'true'); btn.classList.add('btn--primary');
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
      if (e.target === input) { if (e.isTrusted) edited(); input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight + 2) + 'px'; } });
    view.addEventListener('keydown', (e) => { if (e.target === input && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#ask-form', view).requestSubmit(); } });
    view.addEventListener('paste', (e) => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); addFiles(files); } });
    view.addEventListener('change', (e) => { if (e.target.id === 'ask-file') { addFiles([...e.target.files]); e.target.value = ''; } });
    view.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value.trim(); stopMic(true); input.value = ''; input.style.height = 'auto'; send(t); });
    view.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.action === 'attach') $('#ask-file', view).click();
      else if (b.dataset.action === 'mic') toggleMic();
      else if (b.dataset.action === 'reset') { stopMic(true); input.value = ''; chat.length = 0; pics = []; paint(); }
      else if (b.dataset.try) { input.value = b.dataset.try.replace(/ \(add a screenshot\)$/, ''); input.focus(); }
      else if (b.dataset.drop) { pics.splice(Number(b.dataset.drop), 1); paint(); }
      else if (b.dataset.send) sendDraft(Number(b.dataset.send));
      else if (b.dataset.sendDrop) { chat[Number(b.dataset.sendDrop)].send.state = 'dropped'; paint(); }
      else if (b.dataset.sendSwap) { const x = chat[Number(b.dataset.sendSwap)].send; x.channel = x.channel === 'email' ? 'whatsapp' : 'email'; paint(); }
      else if (b.dataset.copy) { try { await navigator.clipboard.writeText(chat[Number(b.dataset.copy)].customer_reply); toast('Copied.'); } catch { toast('Could not copy. Select the text and copy it by hand.'); } }
    });
    paint();
    return { destroy: () => stopMic(true) };
  },
};
