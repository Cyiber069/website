// The window: the sky, what is heard and said, the cards and the notes. The microphone is sent to voice.cjs on this same
// laptop, and what Jarvis says comes back as sound to play here, so the browser can take his own voice out of the microphone.
import { COLORS, known, space } from '/space.js';
import { APPS, linkOf, stateOf } from '/apps.mjs';

const key = location.hash.slice(1);
const $ = (id) => document.getElementById(id);
const post = (path, data = {}) => fetch(path, { method: 'POST', headers: { 'x-jarvis': key }, body: data instanceof Blob || data instanceof ArrayBuffer ? data : JSON.stringify(data) }).then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'That did not work.'); return d; });
const get = (path) => fetch(path, { headers: { 'x-jarvis': key } }).then((r) => (r.ok ? r.json() : null));
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), text === undefined ? {} : { textContent: text }, props);
const toast = (t) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').hidden = true; }, 6000); };
let state = { settings: {}, asks: new Map(), plan: null, pulse: null, schedule: [], may: null, services: [], customers: [], agents: [], graph: { stars: [], links: [] } };

// ---- The sky -------------------------------------------------------------------------------------------------------
let sky; try { sky = space($('sky'), { steady: location.search.includes('still'), labels: $('labels'), onHover: () => {}, onCore: () => home(), onPick: (s) => (s.chat ? openChat(s) : openNote(s.title)) }); } catch (e) { console.error('sky', e); sky = new Proxy({ groups: Object.keys(COLORS), open: async () => {} }, { get: (t, k) => t[k] ?? (() => {}) }); } // no picture is no reason not to listen
let view = 'universe';
const JOBS = { librarian: 'Sorting your old chats into my memory', memory: 'Learning what you like and how you work', morning: 'Getting your day ready', week: 'Going over the week for the company' };
const NAMED = { me: 'about you' };
/** One plain line under the buttons: what the owner is looking at. */
function explain() {
  const k = known(state.graph.stars), thin = Object.entries(k.parts).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([g]) => NAMED[g] ?? g);
  $('what').textContent = { home: 'Your day, and what to look at first.', universe: 'Talk to me here. Each galaxy is something I know. Click a star to read it.', chats: 'Your old Claude chats, sorted by what they are about.', time: 'What I know in the order it happened. Old on the left, new on the right.',
    brain: `${Math.round(k.all * 100)} percent built. It grows with everything I learn about you. Still thin: ${thin.join(' and ')}.` }[view];
  $('teach').hidden = view !== 'brain';
}
function go(name) {
  view = name; for (const b of document.querySelectorAll('.views button')) b.classList.toggle('on', b.dataset.view === name);
  for (const b of $('groups').querySelectorAll('button')) b.classList.remove('on');
  if (name === 'home') home(); else if (name === 'chats') chats(); else { shut(); sky.view(name); }
  explain();
}
document.querySelector('.views').addEventListener('click', (e) => e.target.dataset.view && go(e.target.dataset.view));
async function loadMap() {
  const g = await get('/map'); if (!g) return;
  const same = JSON.stringify(g) === JSON.stringify(state.graph); state.graph = g; if (!same) sky.setMap(g);
  const n = sky.groups.map((x) => [x, g.stars.filter((s) => s.group === x).length]);
  $('groups').replaceChildren(...n.map(([x, c]) => { const li = el('li'), b = el('button'); b.append(el('i'), NAMED[x] ?? x, el('span', c)); b.style.setProperty('--c', COLORS[x]); b.onclick = () => { const on = !b.classList.contains('on'); go(['brain', 'time'].includes(view) ? view : 'universe'); b.classList.toggle('on', on); sky.group(on ? x : ''); }; li.append(b); return li; }));
  $('count').textContent = `${g.stars.length} memories, ${g.links.length} links`; explain();
}

// ---- Notes, home ------------------------------------------------------------------------------------------------------
function panel(...nodes) { $('inside').replaceChildren(...nodes); $('panel').hidden = false; $('panel').scrollTop = 0; $('cards').hidden = true; }
function shut() { $('panel').hidden = true; $('cards').hidden = false; if (['home', 'chats', 'apps'].includes(view)) { view = 'universe'; explain(); for (const b of document.querySelectorAll('.views button')) b.classList.toggle('on', b.dataset.view === view); } }
$('shut').onclick = () => { shut(); sky.group(''); };
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (document.body.classList.contains('stoppable')) $('talk').click(); else if (document.body.classList.contains('opening')) sky.skip(); else if (!$('panel').hidden) $('shut').click(); });
/** All old chats, in sections. */
function chats() {
  const all = state.graph.stars.filter((s) => s.group === 'chats'), parts = new Map();
  for (const s of all) parts.set(s.part ?? 'Other', [...(parts.get(s.part ?? 'Other') ?? []), s]);
  const out = [el('h1', 'Chats'), Object.assign(el('p', all.length ? `${all.length} chats. Click one to read it, or just ask me about it.` : 'No chats are in yet. Press the button and take the file from the email.'), { className: 'meta' })];
  const said = [...$('log').children].filter((e) => /you|jarvis/.test(e.className) && e.textContent.trim()); // what we said just now, all of it
  if (said.length) { const d = el('div'); d.className = 'text'; d.append(...said.map((e) => el('p', `${/you/.test(e.className) ? 'You' : 'Jarvis'}: ${e.textContent.trim()}`))); out.push(el('h3', 'Just now'), d); }
  if (!all.length) out.push(el('button', 'Bring in my Claude chats', { onclick: bringChats, className: 'main' }));
  for (const [name, list] of [...parts].sort((a, b) => (a[0] === 'Other') - (b[0] === 'Other') || b[1].length - a[1].length)) {
    const ul = el('ul'); ul.className = 'list';
    for (const s of list.sort((a, b) => String(b.date).localeCompare(String(a.date)))) { const li = el('li'), b = el('button', undefined, { onclick: () => (s.chat ? openChat(s) : openNote(s.title)) }); b.append(el('span', s.title), el('time', s.date ? new Date(`${s.date.slice(0, 10)}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '')); li.append(b); ul.append(li); }
    out.push(el('h3', `${name}, ${list.length}`), ul);
  }
  panel(...out);
}
/** Text with [[links]] to other memories. Always as text, never as code: a chat can hold anything. */
function rich(text) {
  const box = el('div'); box.className = 'text';
  for (const line of text.split(/\n+/)) { if (!line.trim()) continue; const p = el('p'); line.split(/(\[\[[^\]]+\]\])/).forEach((x) => { const m = /^\[\[([^\]|#]+).*\]\]$/.exec(x); if (!m) return p.append(x); p.append(el('a', m[1], { onclick: () => openNote(m[1]) })); }); box.append(p); }
  return box;
}
function shown(n) {
  const meta = el('p'); meta.className = 'meta'; const g = el('b', n.group); g.style.setProperty('--c', COLORS[n.group] ?? COLORS.other);
  meta.append(g, [n.date && `, ${n.date}`, n.source && `. From: ${n.source}`].filter(Boolean).join(''));
  const back = state.graph.links.flatMap(([a, b]) => { const s = state.graph.stars; return s[b]?.title === n.title ? [s[a].title] : []; });
  const more = back.length ? [el('h3', 'Also in'), ...back.slice(0, 12).map((t) => { const p = el('p'); p.append(el('a', t, { onclick: () => openNote(t) })); return p; })] : [];
  const act = el('div'); act.className = 'row'; act.style.marginTop = '22px';
  const once = (label, sure, path, data, said) => { const b = el('button', label); b.onclick = async () => { if (b.textContent !== sure) { b.textContent = sure; setTimeout(() => { b.textContent = label; }, 4000); return; } try { await post(path, data); toast(said); shut(); loadMap(); } catch (e) { toast(e.message); } }; return b; };
  if (n.file !== false) act.append(once('Forget this', 'Yes, forget it', '/forget', { title: n.title }, 'Forgotten.'), once('Never keep this again', 'Yes, never again', '/never', { name: n.title }, `${n.title} is out and stays out.`));
  shut(); panel(el('h1', n.title), meta, rich(n.body), ...more, act); sky.focus(n.title);
}
async function openNote(title) { const n = await get(`/note?title=${encodeURIComponent(title)}`); if (n) shown(n); else toast(`There is no memory called ${title} yet.`); }
async function signClaude(again) {
  state.signing = { url: '' }; setup();
  try { await post('/claude', { again: again === true }); toast('You are in. Now your chats and your voice.'); } catch (e) { toast(e.message); }
  state.signing = null; setup();
}
async function linkWa() { try { await post('/wa'); toast('On your phone open WhatsApp Business, Settings, Linked devices, Link a device. Then point it at the code.'); } catch (e) { toast(e.message); } }
async function bringChats() { await post('/chats', { open: true }); state.fetching = true; toast('Press Export data on that page, then the link in the email from Claude. I take the file in by myself.'); setup(); }
/** The Mac's own switch for the screen or the mouse. The screen one only works after Jarvis was opened again. */
async function allow(what) {
  if (what === 'screen') state.again = true;
  await post('/allow', { what }); toast('Switch Jarvis on in the page that opened. Is he not in the list? Press plus, add Jarvis and pick Override System Protections.');
  clearInterval(allow.t); let n = 0; allow.t = setInterval(async () => { state.may = await get('/may'); setup(); if (view === 'home') home(); if (state.may?.[what] || ++n > 90) clearInterval(allow.t); if (state.may?.[what]) toast('Thanks. That works now.'); }, 2000);
  setup(); if (view === 'home') home();
}
const againButton = () => (state.again && !state.may?.screen ? [el('button', 'I switched it on. Open Jarvis again', { className: 'again', onclick: () => post('/again') })] : []);
async function connectGpt() { toast('Sign in to ChatGPT in your browser. I will wait here.'); try { await post('/chatgpt'); toast('ChatGPT is connected.'); } catch (e) { toast(e.message); } setup(); }
function picture(file) { shut(); const src = `/made?file=${encodeURIComponent(file)}&k=${encodeURIComponent(key)}`; panel(el('h1', 'Made by ChatGPT'), el('img', undefined, { src, alt: 'The picture ChatGPT made' }), Object.assign(el('p', `Saved in Jarvis, work, ${file}`), { className: 'meta' })); }
function video(file) { shut(); const name = file.split(/[\\/]/).pop(); panel(el('h1', name.replace(/\.mp4$/, '')), el('video', undefined, { src: `/made?file=${encodeURIComponent(file)}&k=${encodeURIComponent(key)}`, controls: true, playsInline: true }), el('button', 'Show me the file', { className: 'again', onclick: () => post('/reveal', { file }).catch((e) => toast(e.message)) }), Object.assign(el('p', `Saved in Jarvis, work, videos, ${name}`), { className: 'meta' })); }
async function openChat(s) { const n = await get(`/chat?id=${encodeURIComponent(s.chat)}`); if (n) shown({ ...n, title: s.title, date: s.date, file: false }); }
/** Everything he can use, and one press for what is not connected yet. */
function apps() {
  view = 'apps'; const part = { on: [], out: [], off: [], browser: [] }; for (const a of APPS) part[stateOf(a, state.services)].push(a);
  const list = (name, items, press) => { if (!items.length) return []; const ul = el('ul'); ul.className = 'plan'; for (const a of items) { const li = el('li', a.name); li.append(el('small', `${a.can[0].toUpperCase()}${a.can.slice(1)}.`)); if (press) li.append(el('button', press, { onclick: () => { window.open(linkOf(a)); post('/connecting', { app: a.name }).catch(() => {}); } })); ul.append(li); } return [el('h3', name), ul]; };
  panel(el('h1', 'My apps'), Object.assign(el('p', 'Press Connect, sign in once, done. Or just tell me: "connect my calendar".'), { className: 'meta' }), ...list('Signed out, press once', part.out, 'Sign in again'), ...list('Connected', part.on), ...list('Not connected yet', part.off, 'Connect'), ...list('I read these in your browser. Stay signed in there', part.browser, 'Open'));
}
function tick(text, small, on, save) { const l = el('label'), i = el('input', undefined, { type: 'checkbox', checked: on, onchange: () => save(i.checked) }), t = el('span', text); l.className = 'switch'; t.append(el('small', small)); l.append(i, t); return l; }
function home() {
  view = 'home'; for (const b of document.querySelectorAll('.views button')) b.classList.toggle('on', b.dataset.view === 'home');
  const h = new Date().getHours(), p = state.plan, fresh = p?.day === new Date().toLocaleDateString('en-CA');
  const pu = state.pulse, now = pu?.day === new Date().toLocaleDateString('en-CA'), working = state.agents.filter((a) => a.status === 'working').map((a) => a.name);
  const out = [el('h1', h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'), Object.assign(el('p', p ? `${fresh ? '' : `From ${p.day}. `}${p.headline || 'What is left for today.'}` : working.includes('morning') ? 'I am going through everything now. Your day is here in a few minutes.' : 'I have not gone through your day yet.'), { className: 'meta' })];
  if (now) { out.push(el('h3', `Your shop, at ${pu.at}`), el('p', pu.line)); const big = [], small = []; for (const x of pu.facts ?? []) { const q = /^([£$€]?\d[\d.,]*\s?[km%]?)\s+(.+)$/i.exec(x); if (q) { const d = el('div'); d.append(el('b', q[1]), el('span', q[2])); big.push(d); } else small.push(el('span', x, { className: 'yes' })); } if (big.length) { const f = el('div'); f.className = 'nums'; f.append(...big); out.push(f); } if (small.length) { const f = el('div'); f.className = 'chips'; f.append(...small); out.push(f); } }
  if (p?.items?.length) { const ul = el('ul'); ul.className = 'plan'; for (const x of p.items) { const li = el('li', x.what); if (x.why) li.append(el('small', x.why)); if (x.reply) { li.append(el('q', x.reply)); li.append(el('button', 'Go with this', { onclick: () => { post('/say', { text: `About "${x.what}": go with the reply you planned: ${x.reply}` }); shut(); } })); } ul.append(li); } out.push(el('h3', 'Look at these first'), ul); }
  const day = el('ul'), t0 = new Date().toLocaleDateString('en-CA'), coming = state.schedule.filter((x) => x.day >= t0).slice(0, 14); day.className = 'day';
  for (const x of coming) { const li = el('li', undefined, { className: x.done ? 'over' : '' }), i = el('input', undefined, { type: 'checkbox', checked: x.done, onchange: () => post('/schedule', { id: x.id, done: i.checked }) }); i.setAttribute('aria-label', `Done: ${x.what}`); li.append(i, el('time', x.day === t0 ? x.at || 'today' : new Date(`${x.day}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })), el('span', x.day === t0 ? x.what : `${x.at ? `${x.at} ` : ''}${x.what}`)); day.append(li); }
  const add = el('form'), at = el('input', undefined, { type: 'time' }), what = el('input', undefined, { placeholder: 'Add something, or just tell me', required: true }); add.className = 'row add'; at.setAttribute('aria-label', 'Time'); what.setAttribute('aria-label', 'What to do'); add.append(at, what, el('button', 'Add')); add.onsubmit = (e) => { e.preventDefault(); post('/schedule', { add: what.value.trim(), at: at.value }).then(() => { what.value = at.value = ''; if (view === 'home') home(); }).catch((x) => toast(x.message)); };
  out.push(el('h3', 'Your schedule'), coming.length ? day : Object.assign(el('p', 'Nothing yet. Say "hey Jarvis, put the supplier call at four on my schedule".'), { className: 'meta' }), add);
  const todo = el('div'); todo.className = 'row'; todo.append(el('button', p ? 'Go through my day again' : 'Get my day ready', { className: p ? '' : 'main', disabled: working.includes('morning'), onclick: async () => { await post('/plan'); toast('On it. This takes a few minutes.'); setTimeout(home, 600); } })); todo.style.marginTop = '14px'; out.push(todo);
  if (p?.word) out.push(el('h3', `Word of the day: ${p.word.word}`), el('p', `${p.word.means} ${p.word.example}`));
  if (p?.songs?.length) { out.push(el('h3', 'Songs you might like'), ...p.songs.map((s) => el('p', s))); }
  if (state.services.length) { const c = el('div'); c.className = 'chips'; c.append(...state.services.map((s) => el('span', s.ok ? s.name : s.pending ? `${s.name}, connecting` : `${s.name}, sign in on claude.ai`, { className: s.ok ? 'yes' : '' }))); c.append(el('button', 'All my apps', { onclick: apps })); out.push(el('h3', 'Connected through Claude'), c); }
  if (state.claudeOn && !state.services.some((s) => /shopify/i.test(s.name))) { const r = el('div'); r.className = 'row'; r.append(el('button', 'Connect Shopify in Claude', { onclick: () => window.open('https://claude.ai/settings/connectors') })); out.push(el('h3', 'I do not see Shopify in your Claude yet'), Object.assign(el('p', 'Connect it there once and I can read your shop without a password.'), { className: 'meta' }), r); }
  const row = el('div'); row.className = 'row'; row.append(el('button', 'Bring in my Claude chats', { onclick: bringChats }), el('button', 'Add a file', { onclick: () => $('file').click() }), el('button', 'Pair my voice again', { onclick: pair }), ...(state.wa ? [el('button', state.wa === 'on' ? 'Open WhatsApp Business' : 'Link WhatsApp Business', { onclick: () => (state.wa === 'on' ? post('/wa', { show: true }) : linkWa()) })] : []), el('button', 'Change his voice', { onclick: () => post('/settings', { nextVoice: true }) }), el('button', state.shop ? 'ACX Agent is linked' : 'Link ACX Agent', { onclick: signIn }), el('button', 'Sign in to Claude again', { onclick: () => { shut(); state.claudeOn = false; signClaude(); } }), el('button', state.chatgpt ? 'ChatGPT is connected' : 'Connect ChatGPT', { onclick: connectGpt }));
  if (state.may?.mac && !(state.may.screen && state.may.touch)) { const r = el('div'); r.className = 'row'; if (!state.may.screen) r.append(el('button', 'Let me see your screen', { onclick: () => allow('screen') })); if (!state.may.touch) r.append(el('button', 'Let me click and type', { onclick: () => allow('touch') })); r.append(...againButton()); out.push(el('h3', 'The Mac still blocks me here'), r); }
  out.push(el('h3', 'Settings'), tick('Talk out loud', 'Off: Jarvis only writes.', state.settings.speak !== false, (v) => post('/settings', { speak: v })), tick('Learn my day', 'Counts the minutes in each app, by name only. Stays on this laptop.', state.settings.learnDay !== false, (v) => post('/settings', { learnDay: v })), ...(state.may?.mac ? [tick('Hear me through my iPhone', 'Say to Siri: add, how many orders today, to my Jarvis list. I do it and your phone rings with the answer. The laptop must be awake.', state.settings.siri === true, (v) => post('/settings', { siri: v }).catch((e) => toast(e.message)))] : []), tick('Hand control', 'Move the stars with your hands in front of the camera. The picture stays in this window.', Boolean(closeHands), handControl), row);
  out.push(Object.assign(el('p', 'Galaxies: ESA/Hubble and NASA. Sky: NASA Deep Star Maps.'), { className: 'meta credit' }));
  const top = $('panel').hidden ? 0 : $('panel').scrollTop, typing = !$('panel').hidden && [...$('panel').querySelectorAll('.add input')].some((i) => i.value); if (typing) return; panel(...out); $('panel').scrollTop = top; explain();
}

// ---- Search, typing, files ------------------------------------------------------------------------------------------------
let finding;
$('find').oninput = () => { clearTimeout(finding); const q = $('find').value.trim(); $('found').hidden = !q; $('groups').hidden = Boolean(q); if (!q) return; finding = setTimeout(async () => { const hits = (await get(`/search?q=${encodeURIComponent(q)}`)) ?? []; $('found').replaceChildren(...(hits.length ? hits.map((n) => { const li = el('li'), b = el('button', n.title, { onclick: () => openNote(n.title) }); b.append(el('small', n.text)); li.append(b); return li; }) : [el('li', 'Nothing about that yet.')])); sky.light(hits.slice(0, 5).map((n) => n.title)); }, 120); };
$('bar').onsubmit = (e) => { e.preventDefault(); const t = $('type').value.trim(); $('type').value = ''; if (t) post('/say', { text: t }).catch((x) => toast(x.message)); };
/** One button for the talk: start it, stop what he says or does, end it. */
function talkButton() { const c = document.body.classList, can = c.contains('busy') || Boolean(playing); c.toggle('stoppable', can); $('talk').textContent = can ? 'Stop' : c.contains('awake') ? 'End chat' : 'Talk to Jarvis'; $('type').placeholder = !micOn ? 'The microphone is off. Type here' : c.contains('awake') ? 'I am listening. Just talk, or type' : 'Say hey Jarvis, or type'; }
$('talk').onclick = async () => { const c = document.body.classList; if (c.contains('stoppable')) { hush(); return post('/stop'); } if (c.contains('awake')) return post('/bye'); if (!micOn && !(await listen(true))) return; speaker(); post('/wake'); };
$('teach').onclick = () => post('/say', { text: 'Ask me one good question about the part of me you know least, so you can learn it. Save my answer.' }).then(() => post('/wake'));
const NAMES = { cheap: 'Cheapest', auto: 'Auto', best: 'Opus' };
$('level').onclick = () => post('/settings', { level: { auto: 'cheap', cheap: 'best', best: 'auto' }[state.settings.level ?? 'auto'] });
$('yes').onclick = () => answer(true); $('no').onclick = () => answer(false);
/** The question on the card: his own before one of an agent, because his own is the one he says out loud. */
const asking = () => { const a = [...state.asks.values()]; return a.find((x) => x.who === 'Jarvis') ?? a[0]; };
function answer(yes) { const a = asking(); if (a) post('/answer', { id: a.id, yes }); }
/** Any sound or video as what the ears want: one line of whole numbers, 16000 a second. */
async function toPcm(data) {
  const buf = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(data), ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000), s = ctx.createBufferSource();
  s.buffer = buf; s.connect(ctx.destination); s.start(); const x = (await ctx.startRendering()).getChannelData(0), out = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = Math.max(-1, Math.min(1, x[i])) * 32767;
  return out.buffer;
}
let closeHands = null, opening = false;
async function handControl(on) {
  if (!on) { closeHands?.(); closeHands = null; return; }
  if (closeHands || opening) return; opening = true;
  try {
    const { hands } = await import('/hands.js'); go('universe');
    closeHands = await hands({ ...sky, at: (list) => { for (const n of [0, 1]) { const d = $(`hand${n}`), h = list[n]; d.hidden = !h; if (h) { d.style.transform = `translate(${h.x}px, ${h.y}px)`; d.classList.toggle('pinch', h.pinch); } } } });
    toast('Pinch and move to turn. A quick pinch opens a star. Two hands to zoom.');
  } catch (e) { console.error('hands', e); toast(/NotAllowed|NotFound/.test(e.name) ? 'I have no camera. Allow it for Jarvis in the privacy settings of this laptop.' : 'Hand control did not start. Run the install line again.'); } finally { opening = false; }
}
async function take(file) {
  if (!file) return;
  if (/^(?:audio|video)\//.test(file.type) || /\.(?:ogg|opus|m4a|mp3|wav|aac)$/i.test(file.name)) { toast('Listening to it.'); try { await post(`/note-in?name=${encodeURIComponent(file.name)}`, await toPcm(await file.arrayBuffer())); } catch (e) { toast(/decode/i.test(e.message) ? 'I cannot open that kind of sound.' : e.message); } return; } toast(`Reading ${file.name}. This can take a minute.`); try { const r = await post('/import', file); toast(`${r.took} are in.`); state.imported = true; await loadMap(); setup(); } catch (e) { toast(e.message); } }
$('file').onchange = () => { take($('file').files[0]); $('file').value = ''; };
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('over'); take(e.dataTransfer.files[0]); });

// ---- First time ------------------------------------------------------------------------------------------------------------
const READ = ['Hey Jarvis, good morning. Tell me what is going on in the business today.', 'Send that customer a message and say the battery ships on Friday, thanks for waiting.', 'Open my chat about payments and give me the best idea you can find in there.', 'Work on the new video while I finish this, and let me know when it is done.'];
let pairing = false, form = false;
/** First Claude and nothing else, then the rest. Never over the voice reading or a password that is being typed. */
function setup() {
  if (pairing || form) return;
  const box = $('setup'), claude = state.claudeOn === true;
  const wa = claude && state.settings.ready === true && ['off', 'scan'].includes(state.wa) && !state.settings.waLater;
  if (wa) { box.hidden = false; document.body.classList.remove('first'); const r = el('div'); r.className = 'row'; r.append(el('button', 'Show the code', { className: 'main', onclick: linkWa }), el('button', 'Later', { onclick: async () => { state.settings.waLater = true; await post('/settings', { waLater: true }); setup(); } })); return box.replaceChildren(el('h2', 'Link WhatsApp Business'), el('p', 'One time. Then I read and answer your customers and your supplier there, never in your own WhatsApp.'), r); }
  box.hidden = state.claudeOn === undefined || (claude && state.settings.ready === true); document.body.classList.toggle('first', !box.hidden && !claude && !state.settings.ready);
  if (box.hidden) return;
  if (!claude) {
    const out = [el('h1', 'First, your Claude'), el('p', state.signing ? 'Your browser is open. Sign in, press Authorize, and come back here.' : 'Sign in once and I can think, talk and work for you.')];
    if (!state.signing) out.push(Object.assign(el('button', 'Sign in to Claude', { onclick: () => signClaude() }), { className: 'main' }));
    else {
      const f = el('form'), i = el('input', undefined, { placeholder: 'Only if the page gives you a code: paste it here', autocomplete: 'off' }); f.className = 'row'; i.style.flex = '1'; i.setAttribute('aria-label', 'Code from the Claude page');
      f.append(i, el('button', 'Go')); f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim()) post('/claude', { code: i.value }).catch((x) => toast(x.message)); i.value = ''; };
      const row = el('div'); row.className = 'row'; if (state.signing.url) row.append(el('button', 'Open the page again', { onclick: () => window.open(state.signing.url) })); row.append(el('button', 'Start over', { onclick: () => signClaude(true) }));
      out.push(f, row);
    }
    return box.replaceChildren(...out);
  }
  const steps = [['Allow the microphone', micOn, () => listen(true)], ['Pair your voice', state.paired, pair],
    ...(state.may?.mac ? [['Let me see your screen', state.may.screen, () => allow('screen')], ['Let me click and type', state.may.touch, () => allow('touch')]] : []),
    ['Bring in your Claude chats', state.imported || state.graph.stars.some((s) => s.group === 'chats' && !s.chat?.startsWith('code_')), bringChats, state.fetching && 'Waiting for the file']];
  const ul = el('ul'), all = steps.every((s) => s[1]); ul.className = 'steps';
  for (const [t, ok, fn, wait] of steps) { const li = el('li', t); li.append(ok ? Object.assign(el('span', 'Done'), { className: 'ok' }) : el('button', wait || 'Do it', { onclick: fn })); ul.append(li); }
  box.replaceChildren(el('h2', 'A few quick things'), ul, Object.assign(el('button', all ? 'Start' : 'Start without the rest', { onclick: async () => { await post('/settings', { ready: true }); state.settings.ready = true; setup(); post('/hello'); } }), { className: all ? 'main' : '' }), ...againButton());
}
let line = 0;
async function pair() {
  if (!state.voice) return toast('The voice files are not on this laptop. Run the install line again.');
  if (!micOn && !(await listen(true))) return;
  if (!$('panel').hidden) shut(); pairing = true; line = 0; post('/pair', { on: true });
  const m = el('div'); m.className = 'meter'; m.append(el('i'));
  $('setup').replaceChildren(el('h2', 'Read this out loud, in your normal voice'), Object.assign(el('p', READ[0]), { className: 'read' }), m, Object.assign(el('p', 'Alone, in a quiet room if you can.'), { id: 'pair-note' }), el('button', 'Cancel', { onclick: () => { pairing = false; post('/pair', { on: false }); setup(); } }));
  $('setup').hidden = false;
}
function signIn() {
  if (!$('panel').hidden) shut(); form = true;
  const f = el('form'), i = el('input', undefined, { type: 'password', placeholder: 'ACX Agent password', autocomplete: 'off', required: true }); f.className = 'row'; i.style.flex = '1'; i.setAttribute('aria-label', 'ACX Agent password');
  f.append(i, Object.assign(el('button', 'Sign in'), { className: 'main' })); f.onsubmit = async (e) => { e.preventDefault(); try { await post('/signin', { password: i.value }); state.shop = true; form = false; toast('ACX Agent is linked.'); setup(); } catch (x) { toast(x.message); } i.value = ''; };
  $('setup').replaceChildren(el('h2', 'Link ACX Agent'), el('p', 'You can skip this. ACX Agent is the program that answers customers on WhatsApp, Gmail and TikTok. Its password was made by the person who set it up, so ask them. With it I can also read and answer those chats for you. Shopify works without it.'), f, el('button', 'Back', { onclick: () => { form = false; setup(); } })); $('setup').hidden = false; i.focus();
}

// ---- Microphone -------------------------------------------------------------------------------------------------------------
let inFront = window.front !== false;
let micOn = false, wantMic = false, stream = null, audio = null, lifeAt = 0, anyMic = false, ticked = Date.now(), triedAt = 0, tries = 0, wiring = 0, turn = Promise.resolve(); // wantMic: the owner did not switch it off
// After the laptop slept, with the lid closed or with another device the microphone can go dead without a word: no sound at all, or only zeros.
// Each start can ding in a Bluetooth headset and lights the microphone, so after four quick tries he waits a minute.
const patience = () => (tries < 4 ? 5000 : 60_000);
setInterval(() => {
  const slept = Date.now() - ticked > 6000; ticked = Date.now(); if (slept) { lifeAt = Date.now(); return; } // it first gets the time to wake up
  if (!wantMic || wiring) return;
  if (!micOn) { if (Date.now() - triedAt > patience()) listen(true); return; }
  if (Date.now() - lifeAt < 4000 || Date.now() - triedAt < patience()) return;
  console.error('microphone', 'went dead, starting it again'); anyMic = !anyMic; listen(true);
}, 2000);
navigator.mediaDevices.addEventListener('devicechange', () => { if (wantMic && (anyMic || !micOn)) { anyMic = false; listen(true); } });
/** One at a time, so there is never a second microphone that stays on. */
function listen(on) { wantMic = on; wiring += 1; return (turn = turn.then(() => wire(on)).finally(() => { wiring -= 1; })); }
async function wire(on) {
  stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); await audio?.close().catch(() => {}); stream = audio = null; micOn = false;
  if (!on) { mic(); return false; }
  triedAt = Date.now(); tries += 1;
  try {
    // Jarvis's own voice comes out of the speakers: taken out of the microphone here, so the owner can talk over him.
    // The laptop's own microphone also with headphones on: one in a Bluetooth headset makes all sound on the Mac worse, and the owner's voice was paired here.
    const own = !anyMic && (await navigator.mediaDevices.enumerateDevices()).find((d) => d.kind === 'audioinput' && !['default', 'communications'].includes(d.deviceId) && /built.?in|macbook/i.test(d.label))?.deviceId;
    stream = await navigator.mediaDevices.getUserMedia({ audio: { ...(own && { deviceId: { ideal: own } }), echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    audio = new AudioContext({ sampleRate: 16000 });
    await audio.audioWorklet.addModule('/mic.js');
    const src = audio.createMediaStreamSource(stream), node = new AudioWorkletNode(audio, 'm'), quiet = audio.createGain(); quiet.gain.value = 0;
    let chain = Promise.resolve(), late = 0;
    lifeAt = Date.now(); node.port.onmessage = ({ data }) => { lifeAt = Date.now(); if (Date.now() - triedAt > 30_000) tries = 0; meter(data); if (late > 40) return; late += 1; chain = chain.then(() => post('/mic', data)).catch(() => {}).finally(() => { late -= 1; }); }; // in order, and never a long line behind
    src.connect(node).connect(quiet).connect(audio.destination);
    // Headphones pulled out or a new microphone: start again with what is there.
    stream.getTracks()[0].onended = () => { micOn = false; triedAt = Date.now() - 3500; mic(); };
    micOn = true;
  } catch (e) { if (tries === 1) console.error('microphone', e); micOn = false; if (tries === 1) toast('Jarvis has no microphone. Allow it for Jarvis in the privacy settings of this laptop.'); }
  mic(); setup(); return micOn;
}
function mic() { document.body.classList.toggle('deaf', !micOn); $('mic').setAttribute('aria-label', micOn ? 'Listening. Click to switch it off.' : 'Not listening. Click to switch it on.'); talkButton(); }
$('mic').onclick = () => { tries = 0; listen(!micOn); };
let loud = 0;
function meter(buf) { const a = new Int16Array(buf); let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * a[i]; const rms = Math.sqrt(s / (a.length / 4)); dip(rms / 32768); loud = Math.min(1, rms / 5200); const bars = $('mic').children; if (inFront) for (let i = 0; i < 5; i++) bars[i].style.height = `${5 + loud * 17 * [0.5, 0.8, 1, 0.75, 0.45][i]}px`; if (!playing) { const v = document.body.classList.contains('awake') ? loud * 0.55 : 0; sky.level(v); if (Math.abs(v - shownV) > 0.05) say(v); } }

// ---- Talking ------------------------------------------------------------------------------------------------------------------
let soundOn = 0, line_ = [], playing = null, out = null, scope = null, vol = null, still = false;
function speaker() { if (!out) { out = new AudioContext(); scope = out.createAnalyser(); scope.fftSize = 512; scope.connect(out.destination); vol = out.createGain(); vol.connect(scope); } if (out.state === 'suspended' && !still) out.resume(); return out; }
/** Somebody talks while he does: at once softer, a moment later still, and he goes on from the same spot when it was nothing. */
function hold(on) {
  if (!out || on === still) return;
  still = on; clearTimeout(hold.t); clearTimeout(hold.max); if (on) hold.max = setTimeout(() => hold(false), 12_000); // never silent for good
  vol.gain.cancelScheduledValues(0); vol.gain.setTargetAtTime(on ? 0.1 : 1, out.currentTime, on ? 0.015 : 0.06);
  if (on) hold.t = setTimeout(() => out.suspend(), 300); else { out.resume(); next(); }
}
/** A tenth of a second of sound that is louder than what is left of his own voice in the microphone: a dip already, before the ears know what it is. */
let left = 0, louder = 0;
function dip(rms) {
  if (!playing || still || !vol) { louder = 0; return; }
  louder = rms > Math.max(0.003, left * 5) ? louder + 1 : 0; left = left * 0.97 + rms * 0.03;
  if (louder !== 2) return;
  vol.gain.setTargetAtTime(0.2, out.currentTime, 0.015); clearTimeout(dip.t); dip.t = setTimeout(() => { if (!still) vol.gain.setTargetAtTime(1, out.currentTime, 0.06); }, 400);
}
/** Plays speech while it is still being made: each piece is put right behind the one before. */
async function play(res, mine, on) {
  if (!res.ok) throw new Error(`sound ${res.status}`);
  const ctx = speaker(), rate = Number(res.headers.get('x-rate')), read = res.body.getReader(), AHEAD = 0.08; let rest = new Uint8Array(0), at = 0, last;
  mine.srcs = []; mine.src = { stop() { read.cancel().catch(() => {}); for (const s of mine.srcs) s.stop(); } };
  for (;;) {
    const { done, value } = await read.read(); if (done || !on()) break;
    const b = new Uint8Array(rest.length + value.length); b.set(rest); b.set(value, rest.length);
    const n = b.length >> 1; rest = b.slice(n * 2); if (!n) continue;
    const buf = ctx.createBuffer(1, n, rate), x = buf.getChannelData(0), v = new DataView(b.buffer); for (let i = 0; i < n; i++) x[i] = v.getInt16(i * 2, true) / 32768;
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(vol); at = Math.max(at, ctx.currentTime + AHEAD); s.start(at); at += buf.duration; mine.srcs.push(s); last = s;
  }
  if (last && on()) await new Promise((ok) => { last.onended = ok; if (ctx.currentTime >= at) ok(); });
}
/** The sentences in the order they were written, each as soon as its sound is ready. */
async function next() {
  if (playing || !line_.length || line_[0].ready === undefined) return;
  if (still || (soundOn && Date.now() - soundOn < 30_000)) return void setTimeout(next, 250); // never over the owner
  const x = line_.shift(); if (!x.ready) return next();
  playing = { id: x.id }; const mine = playing; talkButton(); post('/talking', { on: true }); talkingTo(x);
  try {
    await play(await fetch(`/sound?id=${x.id}`, { headers: { 'x-jarvis': key } }), mine, () => playing === mine);
  } catch (e) { console.error(e); }
  if (playing !== mine) return;
  playing = null; if (line_.length) next(); else quietNow();
}
/** The glow in this window and the one around the whole screen (glow.html) follow his voice. */
const air = new BroadcastChannel('jarvis');
let shownV = 0;
function say(v = shownV) { shownV = v; const c = document.body.classList; c.toggle('talking', Boolean(playing)); $('glow').style.setProperty('--v', v.toFixed(2)); air.postMessage({ v, talking: Boolean(playing), awake: c.contains('awake'), busy: c.contains('busy') }); }
function quietNow() { sky.level(0); say(0); talkButton(); clearTimeout(quietNow.t); quietNow.t = setTimeout(() => { if (!playing) post('/talking', { on: false }); }, 250); }
function hush() { line_ = []; const p = playing; playing = null; hold(false); try { p?.src?.stop(); } catch { /* not started */ } quietNow(); }
const wave = new Uint8Array(512);
setInterval(() => { if (!playing || !scope) return; scope.getByteTimeDomainData(wave); let s = 0; for (const v of wave) s += (v - 128) ** 2; const v = Math.min(1, Math.sqrt(s / wave.length) / 26); sky.level(v); if (Math.abs(v - shownV) > 0.03) say(v); }, 40);
/** Small sounds made here: a soft tone when he starts to listen, a deep one when the sky opens. */
function boom() { try { const c = speaker(), t = c.currentTime, g = c.createGain(); g.connect(c.destination); const o = c.createOscillator(); o.connect(g); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1); o.start(t); o.stop(t + 2.2); } catch { /* no sound */ } } // the opening only: no dings (owner, 2026-12-23)

// ---- The conversation on the screen ------------------------------------------------------------------------------------------
const spans = new Map(); // id of a sentence -> its words on the screen
let mine = null, his = null, doingRow = null;
function row(cls, text) { const l = $('log'), e = el('div', text, { className: cls }), low = l.scrollHeight - l.scrollTop - l.clientHeight < 90; l.append(e); while (l.childElementCount > 80) l.firstElementChild.remove(); if (low) l.scrollTop = l.scrollHeight; down(); return e; }
const down = () => { const l = $('log'); l.scrollTop = l.scrollHeight; clearTimeout(down.t); down.t = setTimeout(function rest() { if (playing || doingRow) down.t = setTimeout(rest, 4000); else if (l.matches(':hover')) down.t = setTimeout(rest, 3000); else fly(); }, 5000 + 45 * (l.lastElementChild?.textContent.length ?? 0)); };
/** What was said is pulled into the black hole, to make room for what comes. All of it stays in Chats. */
function fly() {
  const hole = $('sky').getBoundingClientRect(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let n = 0; if (doingRow) doingNow('');
  for (const e of $('log').children) {
    if (e.classList.contains('gone')) continue;
    const r = e.getBoundingClientRect();
    if (r.height && !calm && !document.hidden) {
      const c = e.cloneNode(true), x = hole.left + hole.width / 2 - r.left - r.width / 2, y = hole.top + hole.height * 0.47 - r.top - r.height / 2;
      c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`; $('fly').append(c);
      c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * 0.35}px, ${y * 0.45}px) scale(.72)`, opacity: 0.95, offset: 0.5 }, { transform: `translate(${x}px, ${y}px) scale(.02) rotate(${n % 2 ? -50 : 50}deg)`, opacity: 0 }], { duration: 900, delay: n++ * 90, easing: 'cubic-bezier(.55, 0, .85, .45)', fill: 'both' }).finished.finally(() => c.remove());
    }
    e.classList.add('gone');
  }
  his = mine = null;
}
function yours(text, done) { if (!mine) { fly(); mine = row('you hear', text); } mine.textContent = text; if (done) { mine.className = 'you'; mine = null; } down(); }
/** What he says, sentence by sentence. The one he is at stands out. */
function hisLine(x) { doingNow(''); if (!his || his.dataset.whole) { if (his) { his.className = 'jarvis live'; his.textContent = ''; delete his.dataset.whole; } else his = row('jarvis live', ''); spans.clear(); } const e = el('span', `${x.text} `); spans.set(x.id, e); his.append(e); down(); }
function hisText(text) { doingNow(''); if (his) return; his = row('jarvis', text); his.dataset.whole = '1'; down(); } // his sentences may still follow, they take its place
function talkingTo(x) { for (const [id, e] of spans) e.classList.toggle('now', id === x.id); }
function doingNow(text) { if (!text) { doingRow?.remove(); doingRow = null; return; } if (!doingRow) doingRow = row('doing', text); else { doingRow.textContent = text; $('log').append(doingRow); } down(); }
function proof(file) { const src = `/made?file=${encodeURIComponent(file)}&k=${encodeURIComponent(key)}`, i = el('img', undefined, { src, alt: 'What he saw', onload: down, onclick: () => panel(el('h1', 'What I saw'), el('img', undefined, { src, alt: '' })) }); row('', '').append(i); }

// ---- What comes in ------------------------------------------------------------------------------------------------------------------
const cards = {
  ask() { const a = asking(); $('ask').hidden = !a; const was = cards.ask.id; cards.ask.id = a?.id; if (!a) return; if (was && was !== a.id) { $('yes').disabled = true; setTimeout(() => { $('yes').disabled = false; }, 700); } // another question took its place under the finger
    $('ask-what').textContent = `${a.who === 'Jarvis' ? '' : `${a.who}: `}${a.what[0].toUpperCase()}${a.what.slice(1)}?`; $('ask-text').textContent = a.text; if (!$('panel').hidden) shut(); },
  agents() { $('agents').hidden = !state.agents.some((a) => a.name !== 'shops'); $('agents').querySelector('ul').replaceChildren(...[...state.agents].reverse().filter((a) => a.name !== 'shops').slice(0, 4).map((a) => { const li = el('li'), b = el('b', a.name), d = el('i'); d.className = `dot ${a.status}`; li.append(d, b, el('small', a.status === 'working' ? JOBS[a.name] ?? a.task.slice(0, 110) : a.result || a.status)); return li; })); },
  people() { $('people').hidden = !state.customers.length; $('people').querySelector('ul').replaceChildren(...state.customers.slice(0, 5).map((c) => { const li = el('li'); li.append(el('b', c.customer), el('small', c.text)); return li; })); },
};
const on = {
  hello(m) {
    Object.assign(state, { wa: m.wa, settings: m.settings, plan: m.plan, pulse: m.pulse, schedule: m.schedule ?? [], may: m.may, services: m.services, agents: m.agents, paired: m.paired, shop: m.shop, chatgpt: m.chatgpt, claudeOn: m.claudeOn, voice: m.voice, asks: new Map(m.asks.map((a) => [a.id, a])) });
    $('level').textContent = NAMES[m.settings.level] ?? 'Auto'; document.body.classList.toggle('awake', m.awake); on.busy(m); cards.ask(); cards.agents(); loadMap().then(setup); if (!$('log').childElementCount) for (const e of (m.log ?? []).slice(-14)) { if (e.type === 'you') row('you', e.text); if (e.type === 'jarvis') row('jarvis', e.text.replace(/^~\s*/, '')); $('log').lastElementChild?.classList.add('gone'); }
    if (!m.claude) toast('Claude Code is not on this laptop yet. Run the install line again.');
  },
  you(m) { yours(m.text, true); his = null; $('from').hidden = true; },
  hearing(m) { yours(m.text); }, sound(m) { soundOn = m.on && document.body.classList.contains('awake') ? Date.now() : 0; },
  jarvis(m) { if (m.text.startsWith('~')) { doingNow(''); his = row('jarvis', m.text.slice(1).trim()); his.dataset.whole = '1'; } else hisText(m.text); },
  line(m) { line_.push(m); hisLine(m); }, voice(m) { const x = line_.find((y) => y.id === m.id); if (x) x.ready = !m.none; else if (!m.none) line_.push({ id: m.id, text: 'In your voice.', ready: true }); next(); }, hush, still(m) { hold(m.on); },
  update(m) { toast(`${m.who[0].toUpperCase()}${m.who.slice(1)}: ${m.text}`); }, problem(m) { doingNow(''); his = null; row('problem', m.text); }, proof(m) { proof(m.file); },
  busy(m) { const was = document.body.classList.contains('busy'); sky.busy(m.busy); document.body.classList.toggle('busy', m.busy); if (!m.busy) doingNow(''); else { his = null; if (!was) doingNow('Thinking'); } talkButton(); say(); }, doing(m) { his = null; doingNow(m.what); },
  awake(m) { document.body.classList.toggle('awake', m.on); talkButton(); say(); },
  ask(m) { state.asks.set(m.id, m); cards.ask(); }, asked(m) { state.asks.delete(m.id); cards.ask(); },
  agents(m) { state.agents = m.agents; cards.agents(); }, customers(m) { state.customers = m.customers; cards.people(); }, services(m) { state.services = m.services; if (view === 'apps') apps(); },
  claude(m) { state.claudeOn = m.on; setup(); }, signing(m) { state.signing = { url: m.url }; setup(); }, imported() { state.imported = true; loadMap().then(setup); }, hands(m) { handControl(m.on); },
  async decode(m) { let pcm = new ArrayBuffer(0); try { pcm = await toPcm(await (await fetch(`/tohear?id=${m.id}`, { headers: { 'x-jarvis': key } })).arrayBuffer()); } catch (e) { console.error('sound', e); } post(`/decoded?id=${m.id}`, pcm); }, chatgpt(m) { state.chatgpt = m.on; setup(); }, picture(m) { picture(m.file); }, video(m) { video(m.file); },
  wa(m) { const was = state.wa; state.wa = m.state; if (m.state === 'on' && was === 'scan') toast('WhatsApp Business is linked.'); setup(); },
  point(m) { air.postMessage({ point: [m.x, m.y] }); },
  settings(m) { state.settings = m.settings; $('level').textContent = NAMES[m.settings.level] ?? 'Auto'; }, pulse(m) { state.pulse = m.pulse; if (view === 'home') home(); }, schedule(m) { state.schedule = m.schedule; if (view === 'home') home(); }, notmine() { mine?.remove(); mine = null; doingNow(''); }, plan(m) { state.plan = m.plan; if (view === 'home') home(); toast('Your plan for today is ready.'); },
  source(m) { sky.light(m.titles); $('from').replaceChildren('From ', ...m.titles.flatMap((t, i) => [i ? ', ' : '', el('a', t, { onclick: () => openNote(t) })])); $('from').hidden = false; },
  remembered(m) { toast(`Saved in ${m.title}`); setTimeout(() => sky.light([m.title]), 900); }, map() { loadMap(); }, view(m) { go(m.view); },
  ears(m) { state.paired = m.paired; if (m.paired && pairing) { pairing = false; toast('Your voice is paired.'); } setup(); },
  pairing(m) { if (!pairing) return; $('setup').querySelector('.meter i').style.width = `${Math.min(100, (m.secs / 14) * 100)}%`; if (m.problem) $('pair-note').textContent = m.problem; else { line = (line + 1) % READ.length; $('setup').querySelector('.read').textContent = READ[line]; } },
};
function connect() { const es = new EventSource(`/events?k=${encodeURIComponent(key)}`); es.onmessage = (e) => { const m = JSON.parse(e.data); on[m.type]?.(m); }; }
connect(); post('/talking', { on: false }).catch(() => {}); // a page that fell over in the middle of a word
// The window never says it is hidden, because he has to hear in the background. So main.cjs says when it is not the one in front, and then nothing is drawn.
addEventListener('front', (e) => { inFront = e.detail; sky.hide(!inFront); if (!inFront) handControl(false); }); // the camera is never on behind other apps
if (!inFront) sky.hide(true);

sky.open(matchMedia('(prefers-reduced-motion: reduce)').matches || /still|back/.test(location.search), () => { boom(); setTimeout(() => document.body.classList.remove('opening'), 600); }).then(() => document.body.classList.remove('opening'));
if (!navigator.webdriver || location.search.includes('mic')) listen(true); else mic();
