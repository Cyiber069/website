// Jarvis: hands free voice on the laptop. "Hey Jarvis, check my morning routine" and it reads out the shop's
// numbers and goes through the customers who need you, one at a time. You say what to answer, it reads the
// reply back, and only a clear "send it" sends it. Anything else you ask goes to ACX Details (POST /api/ask).
// Listening and talking are the browser's own (free). It never listens while it talks, or it would hear itself.
// shortcut: works while this dashboard tab is open, a wake word with the browser closed needs an app on the laptop.
import { get, post } from './api.js';
import { openHere } from './bridge.js';
import { $, el, friendly, html, icon, setHTML } from './ui.js';
import { briefing, cardLine, chatLine, parse, pieces, queueOf, readOut, speakable, wake } from './jarvis-words.js';

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const KEY = 'acx-jarvis';
const PAUSE = 1300;            // silence that ends a sentence
const PAUSE_DICTATE = 2200;    // longer while you say a reply
const AWAKE_IDLE = 45_000;     // then "Hey Jarvis" is needed again
const AWAKE_CARD = 240_000;
const LABEL = { off: 'Jarvis', asleep: 'Say hey Jarvis', listening: 'Listening', thinking: 'Thinking', talking: 'Talking', held: 'Paused' };

let ctx = null, box = null;
let on = false, awake = false, state = 'off', held = false;
let mode = 'idle', queue = [], card = null, draft = null; // draft: { text, to, go() } read out and waiting for a yes
let heard = '', said = '', extra = '', turns = [], turnsAt = 0;
let rec = null, buffer = '', pauseTimer = null, sleepTimer = null, startTimer = null, startedAt = 0;
let awakeUntil = 0;
let run = 0;                   // goes up when you cut in: whatever was still talking stops there

const stored = (v) => { try { if (v === undefined) return localStorage.getItem(KEY); localStorage.setItem(KEY, v); } catch { /* private window */ } return null; };

// ---- What is on screen ------------------------------------------------------------------------------
function paint() {
  if (!box) return;
  box.dataset.state = state;
  $('[data-j-label]', box).textContent = LABEL[state];
  const panel = $('[data-j-panel]', box);
  panel.hidden = !on || (state === 'asleep' && !said);
  setHTML(panel, html`
    <div class="jarvis__head"><b>Jarvis</b><button type="button" class="btn btn--ghost btn--sm" data-j="off">Turn off</button></div>
    ${heard ? html`<p class="meta">You: ${heard}</p>` : ''}
    ${said && !draft ? html`<p>${said}</p>` : ''}
    ${extra ? html`<p class="jarvis__draft">${extra}</p>` : ''}
    ${draft ? html`<p class="meta">To ${draft.to}</p><p class="jarvis__draft">${draft.text}</p>
      <div class="wrap"><button type="button" class="btn btn--primary btn--sm" data-j="send">${icon('i-send')}Send it</button><button type="button" class="btn btn--ghost btn--sm" data-j="no">Do not send</button></div>` : ''}`);
}
function set(next) { state = next; paint(); }

// ---- Talking ----------------------------------------------------------------------------------------
function pickVoice() {
  const v = speechSynthesis.getVoices();
  // A voice on the laptop first: customers' words then never leave it to be spoken.
  return v.find((x) => x.localService && /daniel|george|ryan/i.test(x.name)) || v.find((x) => x.localService && /^en.GB/i.test(x.lang)) || v.find((x) => x.localService && /^en/i.test(x.lang)) || v.find((x) => /^en/i.test(x.lang)) || null;
}
function sayPiece(text) {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(); if (voice) u.voice = voice;
    u.lang = voice?.lang || 'en-GB'; u.rate = 1.05;
    const t = setTimeout(() => { speechSynthesis.cancel(); resolve('late'); }, 6000 + text.length * 130); // Chrome sometimes never says it is done
    u.onend = () => { clearTimeout(t); resolve('ok'); };
    u.onerror = (e) => { clearTimeout(t); resolve(e.error); };
    sayPiece.keep = u; // Chrome drops an utterance nobody holds, and then it never ends
    speechSynthesis.speak(u);
  });
}
async function speak(text) {
  const mine = run;
  said = text; deafen(); set('talking');
  for (const p of pieces(speakable(text))) {
    const how = await sayPiece(p);
    if (mine !== run) return false;
    if (how === 'not-allowed') { said = `${text} (Click anywhere on this page once so Chrome lets me talk.)`; paint(); break; }
  }
  return mine === run;
}

// ---- Listening --------------------------------------------------------------------------------------
function deafen() {
  clearTimeout(startTimer); clearTimeout(pauseTimer); clearTimeout(sleepTimer); pauseTimer = null; buffer = '';
  if (!rec) return;
  const r = rec; rec = null; r.onresult = r.onend = r.onerror = null;
  try { r.abort(); } catch { /* already off */ }
}
function stayAwake() { awakeUntil = Date.now() + (mode === 'idle' ? AWAKE_IDLE : AWAKE_CARD); }
// Counted from the last thing said, not from each time Chrome restarts its microphone.
function planSleep() { clearTimeout(sleepTimer); if (awake) sleepTimer = setTimeout(() => (Date.now() < awakeUntil ? planSleep() : rest()), Math.max(0, awakeUntil - Date.now())); }
function listen() {
  if (!on || held || rec) return;
  set(awake ? 'listening' : 'asleep');
  planSleep();
  const r = rec = new Speech();
  r.lang = 'en-GB'; r.continuous = true; r.interimResults = true;
  r.onresult = (e) => {
    clearTimeout(pauseTimer); pauseTimer = null;
    if (awake) stayAwake();
    let sure = false;
    for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { buffer = `${buffer} ${e.results[i][0].transcript}`.trim(); sure = true; }
    if (awake && !sure) { heard = `${buffer} ${Array.from(e.results).slice(e.resultIndex).map((x) => x[0].transcript).join('')}`.trim(); paint(); }
    if (sure) pauseTimer = setTimeout(flush, mode === 'dictate' ? PAUSE_DICTATE : PAUSE);
  };
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') fail('Chrome is not letting me use the microphone. Click the icon left of the web address, allow the microphone, then press Jarvis again.');
    else if (e.error === 'audio-capture') fail('I cannot find a microphone on this laptop.');
    else if (e.error === 'network') { said = 'Chrome could not reach its speech service. I keep trying.'; paint(); }
  };
  // Chrome stops listening every minute or so: start again, slower when it stopped straight away.
  r.onend = () => { if (rec !== r) return; rec = null; if (buffer && !pauseTimer) flush(); else startTimer = setTimeout(listen, Date.now() - startedAt < 1500 ? 2000 : 200); };
  startedAt = Date.now();
  try { r.start(); } catch { rec = null; startTimer = setTimeout(listen, 2000); }
}
function rest() { awake = false; mode = 'idle'; card = null; draft = null; queue = []; said = ''; heard = ''; extra = ''; if (on) set('asleep'); }
function fail(why) { off(false); said = why; extra = ''; set('off'); $('[data-j-panel]', box).hidden = false; }

function flush() {
  clearTimeout(pauseTimer); pauseTimer = null;
  const text = buffer; buffer = '';
  const after = wake(text);
  if (!text || (!awake && after === null)) { if (!rec) listen(); return; }
  awake = true; heard = after ?? text;
  act(parse(text, mode));
}

// ---- Doing ------------------------------------------------------------------------------------------
/** One thing you said, start to end. Then it listens again. */
async function act(a) {
  const mine = ++run;
  speechSynthesis.cancel(); deafen(); extra = ''; set('thinking');
  try { await DO[a.act](a); }
  catch (err) {
    if (err?.name === 'AuthError') return off();
    if (mine === run) await speak(friendly(err, 'That did not work. Try again.'));
  }
  if (mine === run) { stayAwake(); listen(); }
}

function confirmFirst(d, lead) { draft = d; mode = 'confirm'; return speak(`${lead} ${readOut(d.text)} Shall I send it?`); }

async function next(lead = '') {
  draft = null; card = queue.shift() || null; mode = card ? 'card' : 'idle';
  if (card?.draft) extra = card.draft;
  return speak(`${lead} ${card ? cardLine(card) : 'That is everyone. Nobody else needs you.'}`.trim());
}

/** How a message to the open customer goes out. */
const toCard = (u, text) => ({ text, to: u.customer, forCard: true, go: () => (u.review ? post(`/api/review/${u.id}/approve`, { text }) : post(`/api/urgent/${u.id}/send-draft`, { text })) });

async function sendNow(d) {
  const mine = run;
  draft = null; mode = card ? 'card' : 'idle'; // taken: saying it twice never sends twice
  try { await d.go(); }
  catch (err) { if (err?.name === 'AuthError') throw err; if (mine === run) { draft = d; mode = 'confirm'; } throw err; }
  if (mine !== run) return;
  ctx.refreshOverview();
  if (d.forCard) return next(`Sent to ${d.to}.`);
  if (card) return speak(`Sent to ${d.to}. Back to ${card.customer}. What should I say to them?`);
  return speak(`Sent to ${d.to}. It goes out from the laptop in a moment.`);
}

const DO = {
  hello: () => speak(card ? 'Yes, I am here. What should I say to them?' : 'Yes? What do you need?'),
  async stop() { await speak('Okay. Say hey Jarvis when you need me.'); rest(); },
  next: () => next(),
  again: () => (draft ? confirmFirst(draft, 'It says:') : card ? speak(cardLine(card)) : speak(said || 'I have not said anything yet.')),
  read: () => speak(`${chatLine(card)} What should I say?`),
  no() { draft = null; mode = card ? 'card' : 'idle'; return speak(card ? 'Okay, I did not send it. Tell me what to say, or say next.' : 'Okay, I did not send it.'); },
  unsure: () => speak(mode === 'confirm' ? 'I did not send it. Say send it, change it, or no.' : mode === 'card' ? 'Tell me what to say to them, or say next.' : 'Sorry, say that again?'),
  async done() {
    const u = card;
    await post(u.review ? `/api/review/${u.id}/reject` : `/api/urgent/${u.id}/dismiss`, {});
    ctx.refreshOverview();
    return next(u.review ? 'I threw that draft away.' : 'Cleared.');
  },
  async brief() {
    const mine = run;
    const [ov, list] = await Promise.all([get('/api/overview'), get('/api/urgent')]);
    if (mine !== run) return;
    queue = queueOf(list); card = null; draft = null;
    const news = briefing(ov, queue);
    if (!queue.length) { mode = 'idle'; return speak(news); }
    return next(news);
  },
  async reply(a) {
    if (!card) return DO.ask(a);
    if (!a.text) { mode = 'dictate'; return speak('Okay, what should I say?'); }
    const mine = run, u = card;
    // A draft of the agent's own reply for your OK has no question behind it: your words go as you said them.
    const text = u.review ? a.text : (await post(`/api/urgent/${u.id}/preview`, { answer: a.text })).text;
    if (mine === run) return confirmFirst(toCard(u, text), `To ${u.customer}:`);
  },
  change(a) {
    const was = draft;
    if (was.forCard) { draft = null; return DO.reply(a); } draft = null; mode = card ? 'card' : 'idle';
    return DO.ask({ text: `Change the message you drafted for ${was.to}${a.text ? `: ${a.text}` : ' so it reads better'}. The draft was: ${was.text}` });
  },
  send() { const d = draft || (card?.draft ? toCard(card, card.draft) : null); return d ? sendNow(d) : DO.unsure(); },
  async open({ go }) {
    if (go.url.startsWith('#')) ctx.go(go.url);
    else if (go.url.startsWith('lane:')) {
      const lane = go.url.slice(5);
      if (!(await openHere(lane)).ok && !browse({ whatsapp: 'https://web.whatsapp.com', gmail: 'https://mail.google.com', tiktok: 'https://www.tiktok.com' }[lane])) return blocked();
    } else if (!browse(go.url)) return blocked();
    return speak(`Opening ${go.name}.`);
  },
  async ask(a) {
    const mine = run;
    if (Date.now() - turnsAt > 5 * 60_000) turns = [];
    turns = [...turns.slice(-4), { from: 'owner', text: a.text }];
    const res = await post('/api/ask', { messages: turns, spoken: true });
    if (mine !== run) return;
    turnsAt = Date.now();
    const s = res.send;
    turns.push({ from: 'agent', text: s ? `${res.reply}\n\nMessage drafted (not sent yet): ${s.message}` : res.reply || '' });
    if (s) {
      return confirmFirst({
        text: s.message, to: s.conversation ? s.name : `order ${s.order}`,
        go: () => (s.conversation ? post(`/api/conversations/${s.conversation}/send`, { text: s.message }) : post('/api/ask/send', { order: s.order, channel: s.channel, subject: s.subject, message: s.message })),
      }, `${s.conversation ? `To ${s.name}` : `${s.channel === 'whatsapp' ? 'WhatsApp' : 'Email'} for order ${s.order}`}:`);
    }
    if (res.customer_reply) extra = res.customer_reply;
    return speak(res.reply || 'I have no answer to that.');
  },
};
function browse(url) { const w = window.open(url, '_blank'); if (w) w.opener = null; return Boolean(w); }
const blocked = () => speak('Chrome blocked the new tab. Click the small icon at the end of the web address, choose always allow, then ask me again.');

// ---- On, off and the button -------------------------------------------------------------------------
function turnOn(greet) {
  on = true; stored('1');
  if (greet) { awake = true; act({ act: 'hello' }); } else { rest(); listen(); }
}
function off(forget = true) {
  run++; on = false; deafen(); speechSynthesis.cancel(); rest(); set('off');
  if (forget) stored('0');
}
function press(what) {
  if (what === 'off') return off();
  if (what === 'send') return draft && act({ act: 'send' });
  if (what === 'no') return act({ act: 'no' });
  if (!on) return turnOn(true);
  // The button while it talks or thinks: cut in and listen. While asleep: wake it without the words.
  if (state === 'talking') { run++; speechSynthesis.cancel(); awake = true; stayAwake(); return listen(); }
  if (state === 'asleep') { awake = true; return act({ act: 'hello' }); }
}

/** The page's own voice typing needs the microphone (ACX Details): step aside until it is done. */
export function hold(v) { if (!on) return; held = v; if (v) { run++; speechSynthesis.cancel(); deafen(); set('held'); } else listen(); }

export function mountJarvis(shared, host) {
  if (!Speech || !window.speechSynthesis) return; // no voice in this browser: no button
  ctx = shared;
  speechSynthesis.getVoices(); // starts loading them
  box = el(html`<div class="jarvis" data-state="off"><section class="jarvis__panel" data-j-panel aria-label="Jarvis" hidden></section>
    <button type="button" class="jarvis__btn" data-j="main" title="Talk to Jarvis">${icon('i-voice')}<span data-j-label role="status">Jarvis</span></button></div>`);
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-j]'); if (b) press(b.dataset.j); });
  host.append(box);
  // On last time and the microphone is allowed: listen straight away, no press needed.
  if (stored() === '1') navigator.permissions?.query({ name: 'microphone' }).then((p) => { if (p.state === 'granted' && !on) turnOn(false); }).catch(() => {});
}
/** Signed out: nothing listens on the sign in page. It comes back on after signing in. */
export function unmountJarvis() { if (box) { if (on) off(false); box.remove(); box = null; } }
