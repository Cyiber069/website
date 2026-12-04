// The village: a pixel forest where every agent has a house. Working agents stand at their workbench with a glow;
// idle ones wander; at night (20:00 to 06:00, this device's clock) idle agents sleep in their house.
// Pure drawing from the app state: no AI, no cost.
(function () {
  const W = 320, H = 180; // drawn small and scaled up, so every pixel shows
  window.Village = function (canvas, onPick) {
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let agents = [], working = {}, meeting = false, raf = 0, dead = false, t0 = performance.now(), hover = null;
    const rnd = (s) => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) | 0; return () => { x = (x * 1664525 + 1013904223) | 0; return ((x >>> 0) % 1000) / 1000; }; };
    const r = rnd('forest');
    const trees = Array.from({ length: 70 }, () => ({ x: Math.floor(r() * W), y: Math.floor(12 + r() * (H - 12)), s: 0.7 + r() * 0.6 }));
    const flowers = Array.from({ length: 90 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * H), c: ['#ffd166', '#ff8fb1', '#fff', '#b79cff'][Math.floor(r() * 4)] }));

    function layout(list) {
      // houses on a loose grid around the centre square; the Lead and the Chief live in the middle
      const n = list.length, cols = Math.ceil(Math.sqrt(n * 1.8)), rows = Math.ceil(n / cols);
      const cw = (W - 40) / cols, ch = (H - 50) / rows;
      return list.map((a, i) => {
        const c = i % cols, rr = Math.floor(i / cols), j = rnd(a.id);
        const hx = Math.round(20 + c * cw + cw / 2 + (j() - 0.5) * 8), hy = Math.round(30 + rr * ch + ch / 2 + (j() - 0.5) * 6);
        const old = agents.find(o => o.id === a.id);
        return Object.assign({ x: hx + 10, y: hy + 12, tx: hx + 10, ty: hy + 12, wait: 0 }, old || {}, a, { hx, hy, big: a.isLead || a.id === 'chief' });
      });
    }
    function set(list, work, meet) {
      agents = layout(list);
      working = work || {};
      meeting = !!meet;
    }
    const SQ = { x: W / 2, y: H / 2 + 2 }; // the meeting square where the paths cross
    function square(night) {
      px(SQ.x - 22, SQ.y - 13, 44, 26, night ? '#4a4030' : '#d9c48f'); // paved square
      px(SQ.x - 10, SQ.y - 5, 20, 10, '#0004');
      px(SQ.x - 9, SQ.y - 6, 18, 9, '#8a5a3c'); px(SQ.x - 9, SQ.y - 6, 18, 2, '#a8754f'); // round-ish table
      px(SQ.x - 13, SQ.y - 20, 1, 8, '#6b4428'); px(SQ.x - 17, SQ.y - 23, 9, 4, '#e9d7b5'); // sign
      if (meeting) { const f = Math.floor((performance.now() - t0) / 300) % 2; px(SQ.x - 1, SQ.y - 9, 2, 2, f ? '#ffd166' : '#ff9f6b'); } // the candle is lit
    }
    function seat(a, i, n) { // a place around the table; the Chief at the head
      if (a.id === 'chief') return [SQ.x, SQ.y - 12];
      const ang = Math.PI * (0.15 + 1.7 * i / Math.max(1, n - 1)) + Math.PI / 2;
      return [SQ.x + Math.cos(ang) * 21, SQ.y + 2 + Math.sin(ang) * 11];
    }
    // trees stay out of the way of houses
    const clear = (x, y) => !agents.some(a => Math.abs(a.hx - x) < 16 && Math.abs(a.hy - y) < 16);

    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    function house(a, night) {
      const { hx: x, hy: y } = a, w = a.big ? 18 : 14, h = a.big ? 12 : 10;
      px(x - w / 2 - 1, y + h, w + 2, 2, '#0006');
      px(x - w / 2, y, w, h, '#e9d7b5'); px(x - w / 2, y + h - 2, w, 2, '#c9b08a');
      for (let i = 0; i < w / 2 + 2; i++) px(x - w / 2 - 2 + i, y - i * 0.8, w + 4 - i * 2, 1, a.color); // roof in the agent's colour
      px(x - 2, y + h - 6, 4, 6, '#6b4428');
      const lit = night && !working[a.id];
      px(x + w / 2 - 5, y + 3, 3, 3, lit ? '#ffe08a' : '#4a6b8c');
      if (lit && !still) { const z = Math.floor((performance.now() - t0) / 600) % 3; ctx.fillStyle = '#fff'; ctx.font = '6px monospace'; ctx.fillText('z'.repeat(z + 1), x + w / 2 - 2, y - 6 - z * 2); }
    }
    function person(a, bob) {
      const { x, y } = a;
      px(x - 2, y + 5, 5, 1, '#0005');
      px(x - 1, y - 4 + bob, 3, 3, '#ffd9a8'); // head
      px(x - 2, y - 1 + bob, 5, 4, a.color); // body
      px(x - 2, y + 3, 2, 2, '#2b2f55'); px(x + 1, y + 3, 2, 2, '#2b2f55');
    }
    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); // world is 320x180; the canvas is 3x so name tags stay sharp
      const hour = new Date().getHours(), night = hour >= 20 || hour < 6;
      // ground
      px(0, 0, W, H, night ? '#1d3a2a' : '#4fae5a');
      for (const f of flowers) px(f.x, f.y, 1, 1, night ? '#2c5a3c' : f.c);
      px(W / 2 - 40, H / 2 - 4, 80, 8, night ? '#4a4030' : '#d9c48f'); px(W / 2 - 4, 20, 8, H - 30, night ? '#4a4030' : '#d9c48f'); // paths
      square(night);
      const sorted = [...trees.filter(t => clear(t.x, t.y)).map(t => ({ t })), ...agents.map(a => ({ a }))].sort((p, q) => (p.t ? p.t.y : p.a.y) - (q.t ? q.t.y : q.a.y));
      for (const o of sorted) {
        if (o.t) { const { x, y, s } = o.t; px(x, y, 2, 3, '#6b4428'); px(x - 3 * s, y - 4 * s, 8 * s, 5 * s, night ? '#143024' : '#2f8a45'); px(x - 2 * s, y - 7 * s, 6 * s, 4 * s, night ? '#18392b' : '#3fa356'); continue; }
        const a = o.a, busy = working[a.id];
        house(a, night);
        if (meeting) { // everyone walks to the square and sits round the table
          const others = agents.filter(x => x.id !== 'chief'), [tx, ty] = seat(a, others.indexOf(a), others.length);
          const d = Math.hypot(tx - a.x, ty - a.y);
          if (d > 0.6 && !still) { a.x += (tx - a.x) / d * Math.min(d, 0.6); a.y += (ty - a.y) / d * Math.min(d, 0.6); } else { a.x = tx; a.y = ty; }
          person(a, 0);
          continue;
        }
        if (busy) { // at the workbench beside the house, with a glow
          a.x += (a.hx + 12 - a.x) * 0.1; a.y += (a.hy + 10 - a.y) * 0.1;
          px(a.hx + 9, a.hy + 13, 7, 2, '#8a5a3c');
          ctx.globalAlpha = 0.35 + 0.25 * Math.sin(now / 250); px(a.x - 4, a.y - 7, 9, 13, a.color); ctx.globalAlpha = 1;
          person(a, still ? 0 : Math.round(Math.sin(now / 150)));
        } else if (night) { a.x = a.hx; a.y = a.hy + 8; } // asleep inside: nobody drawn
        else { // wander near home
          if (still) { a.x = a.hx + 10; a.y = a.hy + 14; }
          else if (Math.hypot(a.tx - a.x, a.ty - a.y) < 1) { if (--a.wait < 0) { a.tx = a.hx + (Math.random() - 0.5) * 50; a.ty = a.hy + 10 + Math.random() * 20; a.wait = 60 + Math.random() * 180; } }
          else { const d = Math.hypot(a.tx - a.x, a.ty - a.y); a.x += (a.tx - a.x) / d * 0.25; a.y += (a.ty - a.y) / d * 0.25; }
          a.x = Math.max(4, Math.min(W - 4, a.x)); a.y = Math.max(10, Math.min(H - 6, a.y));
          person(a, still ? 0 : Math.round(Math.sin(now / 120 + a.hx) * 0.6));
        }
      }
      if (night) { ctx.fillStyle = '#0a1030'; ctx.globalAlpha = 0.35; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      if (meeting) { // who is talking: the Chief, then each teammate in turn
        const speakers = agents.filter(a => Math.hypot(a.x - SQ.x, a.y - SQ.y) < 30), k = Math.floor((performance.now() - t0) / 1800) % Math.max(1, speakers.length);
        const sp = speakers.find(a => a.id === 'chief' && k === 0) || speakers[k];
        if (sp) { ctx.font = '5px monospace'; ctx.textAlign = 'center'; px(sp.x - 9, sp.y - 16, 18, 8, '#fff'); px(sp.x - 1, sp.y - 8, 2, 2, '#fff'); ctx.fillStyle = '#222'; ctx.fillText('· · ·', sp.x, sp.y - 10); }
      }
      // name tags, drawn last so they are always readable
      ctx.font = '5px monospace'; ctx.textAlign = 'center';
      for (const a of agents) {
        const label = a.name + (working[a.id] ? ' *' : '');
        const lw = label.length * 3 + 4;
        px(a.hx - lw / 2, a.hy + (a.big ? 14 : 12) + 2, lw, 7, hover === a ? '#fff' : '#000a');
        ctx.fillStyle = hover === a ? '#000' : '#fff'; ctx.fillText(label, a.hx, a.hy + (a.big ? 14 : 12) + 7);
      }
      if (meeting) { px(SQ.x - 17, SQ.y + 15, 34, 7, '#b8452e'); ctx.fillStyle = '#fff'; ctx.fillText('MEETING', SQ.x, SQ.y + 20); } // on top of everything
    }
    const pos = (e) => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
    const pick = (e) => { const [x, y] = pos(e); return agents.find(a => Math.abs(a.hx - x) < 11 && y > a.hy - 10 && y < a.hy + 22) || agents.find(a => Math.hypot(a.x - x, a.y - y) < 6); };
    canvas.addEventListener('pointermove', e => { hover = pick(e) || null; canvas.style.cursor = hover ? 'pointer' : 'default'; });
    canvas.addEventListener('click', e => { const a = pick(e); if (a) onPick(a.id); });
    raf = requestAnimationFrame(frame);
    return { set, destroy() { dead = true; cancelAnimationFrame(raf); } };
  };
})();
