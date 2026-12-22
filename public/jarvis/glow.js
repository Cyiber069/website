// The blue light around the screen while he listens, works or talks. The title tells main.cjs when it is needed.
const g = document.getElementById('g'); let off;
new BroadcastChannel('jarvis').onmessage = ({ data: m }) => {
  const on = m.talking || m.awake || m.busy;
  g.style.setProperty('--v', (m.talking ? 0.25 + m.v * 0.75 : m.v * 0.6).toFixed(2));
  g.classList.toggle('on', on); g.classList.toggle('busy', m.busy && !m.talking);
  clearTimeout(off); if (on) document.title = 'on'; else off = setTimeout(() => { document.title = 'off'; }, 600); // after it faded
};
