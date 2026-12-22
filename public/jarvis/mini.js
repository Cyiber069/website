// The strip in the corner while the owner works in another app. Its title tells main.cjs when to show it.
const key = location.hash.slice(1), $ = (id) => document.getElementById(id), box = document.querySelector('main');
const asks = new Map(); let off;
const post = (path, data) => fetch(path, { method: 'POST', headers: { 'x-jarvis': key }, body: JSON.stringify(data) });
function put(title, text, secs = 9) { if (asks.size && title !== 'ask') return; $('w').textContent = title === 'ask' ? '' : title; $('t').textContent = text; $('q').hidden = true; document.title = 'on'; clearTimeout(off); if (secs) off = setTimeout(() => { document.title = 'off'; }, secs * 1000); }
function ask() { const a = [...asks.values()][0]; if (!a) { document.title = 'off'; return; } put('ask', a.text, 0); $('w').textContent = `${a.what[0].toUpperCase()}${a.what.slice(1)}?`; $('q').hidden = false; }
for (const [id, yes] of [['y', true], ['n', false]]) $(id).onclick = () => { const [first] = asks.keys(); if (first) post('/answer', { id: first, yes }); };
const on = {
  hello(m) { for (const a of m.asks) asks.set(a.id, a); if (asks.size) ask(); }, ask(m) { asks.set(m.id, m); ask(); }, asked(m) { asks.delete(m.id); ask(); },
  hearing(m) { put('You', m.text); }, you(m) { put('You', m.text); }, chime() { put('Jarvis', 'Yes?', 5); }, doing(m) { put('Jarvis', m.what); }, line(m) { put('Jarvis', m.text, 6 + m.text.length / 14); },
  jarvis(m) { if (m.text.startsWith('~')) put('Jarvis', m.text.slice(1).trim(), 5); }, update(m) { put(m.who, m.text, 14); }, problem(m) { put('Jarvis', m.text, 12); }, busy(m) { box.classList.toggle('busy', m.busy); },
};
new EventSource(`/events?k=${encodeURIComponent(key)}`).onmessage = (e) => { const m = JSON.parse(e.data); on[m.type]?.(m); };
