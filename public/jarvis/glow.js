// The blue light around the screen while he listens, works or talks. The title tells main.cjs when it is needed.
const g = document.getElementById('g'); let off;
let ring = null;
/** A ring where the owner asked to be shown. */
function point([x, y]) {
  ring?.remove(); clearTimeout(point.t); clearTimeout(off); const r = ring = document.createElement('i');
  r.style.cssText = `position:fixed;left:${x * 100}vw;top:${y * 100}vh;width:90px;height:90px;margin:-45px;border:5px solid #3d8bff;border-radius:50%;box-shadow:0 0 26px #3d8bff`;
  document.body.append(r); document.title = `point ${Date.now()}`; // a new title each time, so it moves to the screen the owner is on
  point.t = setTimeout(() => { r.remove(); ring = null; if (!g.classList.contains('on')) document.title = 'off'; }, 6000);
}
new BroadcastChannel('jarvis').onmessage = ({ data: m }) => {
  if (m.point) return point(m.point);
  const on = m.talking || m.awake || m.busy;
  g.style.setProperty('--v', (m.talking ? 0.25 + m.v * 0.75 : m.v * 0.6).toFixed(2));
  g.classList.toggle('on', on); g.classList.toggle('busy', m.busy && !m.talking);
  clearTimeout(off); if (on) document.title = 'on'; else off = setTimeout(() => { if (!ring) document.title = 'off'; }, 600); // after it faded
};
