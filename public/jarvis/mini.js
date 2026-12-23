// What stands on the screen while the owner works in another app: a question that needs a yes, or a small stop button.
// Nothing he says is written here, the blue light and his voice are enough. The title tells main.cjs when to show it.
const key = location.hash.slice(1), $ = (id) => document.getElementById(id);
const asks = new Map(); let busy = false, talking = 0, late, bad = '', off;
const post = (path, data = {}) => fetch(path, { method: 'POST', headers: { 'x-jarvis': key }, body: JSON.stringify(data) });
let shownId; const asking = () => { const a = [...asks.values()]; return a.find((x) => x.who === 'Jarvis') ?? a[0]; }; // his own question first, he says that one out loud
function draw() {
  const a = asking(), stop = !a && !bad && (busy || Date.now() < talking);
  $('ask').hidden = !a && !bad; $('q').hidden = !a; $('s').hidden = !stop;
  if (a && shownId && shownId !== a.id) { $('y').disabled = true; setTimeout(() => { $('y').disabled = false; }, 700); } shownId = a?.id; // another question took its place under the finger
  if (a) { $('w').textContent = `${a.what[0].toUpperCase()}${a.what.slice(1)}?`; $('t').textContent = a.text; } else if (bad) { $('w').textContent = bad.who; $('t').textContent = bad.text; }
  document.title = a || bad ? 'on' : stop ? 'stop' : 'off'; clearTimeout(late); if (stop && !busy) late = setTimeout(draw, talking - Date.now() + 50);
}
for (const [id, yes] of [['y', true], ['n', false]]) $(id).onclick = () => { const a = asking(); if (a) post('/answer', { id: a.id, yes }); };
$('s').onclick = () => { post('/stop'); talking = 0; draw(); };
$('ask').onclick = () => { if (bad) { bad = ''; post('/open'); draw(); } };
const tell = (who, text) => { bad = { who, text }; draw(); clearTimeout(off); off = setTimeout(() => { bad = ''; draw(); }, 14_000); };
const on = {
  hello(m) { busy = m.busy; for (const a of m.asks) asks.set(a.id, a); draw(); }, ask(m) { asks.set(m.id, m); draw(); }, asked(m) { asks.delete(m.id); draw(); },
  busy(m) { busy = m.busy; draw(); }, line(m) { talking = Math.max(talking, Date.now()) + m.text.length * 65; draw(); }, hush() { talking = 0; draw(); },
  update(m) { if (m.serious) tell(m.who, m.text); }, problem(m) { tell('Jarvis', m.text); },
};
new EventSource(`/events?k=${encodeURIComponent(key)}`).onmessage = (e) => { const m = JSON.parse(e.data); on[m.type]?.(m); };
