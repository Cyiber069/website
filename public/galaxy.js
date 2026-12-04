// The brain drawn as a galaxy around a black hole: the agents orbit the core, each chapter is a star
// cloud, each page a bright star and each rule a spark around it, with the links drawn as a faint web.
// When an agent reads a page, its star flares and a beam runs from the agent to the page.
// Plain canvas 2D, no libraries.
(function () {
  const PAL = ['#b79cff', '#8fb4ff', '#e0a8ff', '#7fd6ff', '#ff9fd8', '#a8b8ff', '#c6a0ff', '#9be7ff', '#f0b8ff', '#8ea2ff', '#e3c6ff', '#7ee0e8', '#ffb3e6', '#a3c4ff', '#cfa8ff', '#9fd0ff'];
  function rng(seed) { let s = 7; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) | 0; return () => { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; }; }
  const sprites = new Map();
  function sprite(color) { // soft round glow, drawn once per colour and reused
    let c = sprites.get(color);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.12, color); grad.addColorStop(0.4, color + '55'); grad.addColorStop(1, color + '00');
      g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
      sprites.set(color, c);
    }
    return c;
  }
  let flareImg = null;
  function flare() { // a bright star with four soft spikes, for the agents
    if (flareImg) return flareImg;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 30); r.addColorStop(0, '#ffffff'); r.addColorStop(0.25, '#ffffffcc'); r.addColorStop(1, '#ffffff00');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    for (const [w, h] of [[128, 3], [3, 128]]) { const l = g.createRadialGradient(64, 64, 0, 64, 64, 64); l.addColorStop(0, '#ffffffdd'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(64 - w / 2, 64 - h / 2, w, h); }
    return (flareImg = c);
  }
  function nebula() { // the purple space behind everything, painted once
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const g = c.getContext('2d'), r = rng('nebula');
    g.fillStyle = '#04030a'; g.fillRect(0, 0, 1024, 640);
    const blob = (x, y, rad, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col + a); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 640); };
    for (let i = 0; i < 26; i++) blob(r() * 1024, r() * 640, 80 + r() * 260, ['#3a1d6e', '#24205e', '#4a1f5c', '#1b2a5c', '#2d1650'][i % 5], ['30', '44', '22'][i % 3]);
    blob(512, 320, 300, '#5b3aa8', '26');
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(220,225,255,${(0.15 + r() * 0.6).toFixed(2)})`; const s = r() < 0.06 ? 1.6 : 0.8; g.fillRect(r() * 1024, r() * 640, s, s); }
    return c;
  }

  window.Galaxy = function (canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const light = Math.min(innerWidth, innerHeight) < 700; // phones get fewer particles
    let W = 0, H = 0, dpr = 1, nodes = [], edges = [], hubs = [], byId = new Map(), agents = [], agentEdges = [], dust = [], disk = [], signals = [];
    let yaw = 0.6, pitch = innerWidth < 700 ? 0.75 : 0.2, zoom = 1.2, zoomT = 1.2, selected = null, hover = null, pulses = [], raf = 0, dead = false, dim = null;
    let groups = null, showLinks = true, paused = still, watch = false, clock = 0, last = 0, fpsN = 0, fpsT = 0;
    const cam = { x: 0, y: 0, z: 0 }, camT = { x: 0, y: 0, z: 0 }, core = { x: 0, y: 0, z: 0 };
    const ptrs = new Map(); let moved = 0, pinch = 0, lastTouch = 0, down = [0, 0];
    const bg = nebula();

    // the accretion disk: particles circling the core, faster near the middle
    const dr = rng('disk');
    disk = Array.from({ length: light ? 1000 : 2600 }, () => {
      const rad = 62 + Math.pow(dr(), 1.4) * 150;
      return { r: rad, a: dr() * Math.PI * 2, y: (dr() - 0.5) * (rad - 55) * 0.05, w: 0.9 / Math.pow(rad / 62, 1.5), s: 0.8 + dr() * 1.6, c: dr() < 0.55 ? '#ffffff' : dr() < 0.5 ? '#d9c8ff' : '#a78bfa' };
    });

    function setData(g) {
      const chapters = [...new Set(g.nodes.map(n => n.chapter))].sort();
      const center = new Map();
      chapters.forEach((c, i) => { // chapters sit around the core in a flattened galaxy
        const a = i / chapters.length * Math.PI * 2 + 0.4, R = 400 + (i % 2) * 110, y = ((i % 3) - 1) * 70;
        center.set(c, { x: Math.cos(a) * R, y, z: Math.sin(a) * R, color: PAL[i % PAL.length] });
      });
      const list = g.nodes.slice();
      for (const c of chapters) if (!list.some(n => n.chapter === c && n.isIndex)) { // a chapter without an index still gets a centre
        const any = list.find(n => n.chapter === c);
        list.push({ id: 'hub:' + c, title: any.chapterName || c, chapter: c, chapterName: any.chapterName, isIndex: true, virtual: true, kind: 'note', words: 0 });
      }
      const place = (c, rmin, rmax, rand) => {
        const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), r = rmin + rand() * (rmax - rmin);
        return { x: c.x + r * Math.sin(ph) * Math.cos(th), y: c.y + r * Math.cos(ph) * 0.6, z: c.z + r * Math.sin(ph) * Math.sin(th) };
      };
      const made = new Map(), ids = new Map(list.map(n => [n.id, n]));
      const build = (n) => {
        if (made.has(n.id)) return made.get(n.id);
        const c = center.get(n.chapter), rand = rng(n.id);
        let pos;
        if (n.isIndex) pos = { x: c.x, y: c.y, z: c.z };
        else if (n.kind === 'idea') { const par = ids.get(n.parent), pp = par ? build(par) : c, big = par && par.isIndex; pos = place(pp, big ? 26 : 9, big ? 70 : 30, rand); }
        else pos = place(c, 48, 105, rand);
        const node = Object.assign({}, n, pos, { color: c.color, tw: rand() * 6, size: n.isIndex ? 6.5 : n.kind === 'idea' ? 1.5 : 3 + Math.min(2, (n.words || 0) / 600) });
        made.set(n.id, node); return node;
      };
      nodes = list.map(build);
      byId = new Map(nodes.map(n => [n.id, n]));
      hubs = nodes.filter(n => n.isIndex);
      for (const h of hubs) h.ideas = nodes.filter(n => n.chapter === h.chapter && n.kind === 'idea').length;
      const hubOf = new Map(hubs.map(h => [h.chapter, h]));
      edges = g.edges.map(([a, b]) => [byId.get(a), byId.get(b)]).filter(e => e[0] && e[1]).map(([a, b]) => ({ a, b, cross: a.chapter !== b.chapter, idea: a.kind === 'idea' || b.kind === 'idea' }));
      for (const n of nodes) if (!n.isIndex && n.kind !== 'idea' && hubOf.get(n.chapter).virtual) edges.push({ a: n, b: hubOf.get(n.chapter) });
      const rand = rng('dust');
      dust = Array.from({ length: light ? 400 : 1100 }, () => { // stars scattered through the galaxy's disk
        const a = rand() * Math.PI * 2, r = 140 + Math.pow(rand(), 0.8) * 640;
        return { x: Math.cos(a) * r, y: (rand() - 0.5) * 140 * (1 - r / 900), z: Math.sin(a) * r, s: 0.4 + rand() * 1.1, a: 0.15 + rand() * 0.5 };
      });
      signals = Array.from({ length: still ? 0 : Math.min(90, Math.ceil(edges.length / 12)) }, (_, i) => ({ e: Math.floor(rng('s' + i)() * edges.length), u: rng('u' + i)(), v: 0.004 + rng('v' + i)() * 0.006 }));
      if (selected && !byId.has(selected)) selected = null;
      groups = null;
      linkAgents();
    }

    let agentList = [];
    function setAgents(list) { agentList = list || []; linkAgents(); }
    function linkAgents() { // agents orbit just outside the disk; faint lines run to the chapters they read
      agents = agentList.map((a, i) => Object.assign({ x: 0, y: 0, z: 0 }, agents.find(o => o.id === a.id) || {}, a, { slot: i / Math.max(1, agentList.length) * Math.PI * 2, ring: 255 + (i % 3) * 26, lift: ((i % 2) ? 1 : -1) * 14 }));
      agentEdges = [];
      for (const a of agents) for (const ch of a.reads || []) { const h = hubs.find(x => x.chapter === ch); if (h) agentEdges.push({ a, b: h }); }
    }

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
    }
    function project(p) {
      const px = p.x - cam.x, py = p.y - cam.y, pz = p.z - cam.z;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x = px * cy - pz * sy, z0 = px * sy + pz * cy;
      const y = py * cp - z0 * sp, z = py * sp + z0 * cp;
      const k = 1000 / (1000 + z + 600) * zoom * Math.min(W / 980, H / 620);
      return { sx: W / 2 + x * k, sy: H / 2 + y * k, k, z };
    }
    const fade = (z) => Math.max(0.22, Math.min(1, 1 - (z - 100) / 1000)); // far things are dimmer, which gives the depth
    function glow(p, color, radius, alpha) {
      if (alpha <= 0.01 || radius < 0.3 || p.sx < -radius || p.sy < -radius || p.sx > W + radius || p.sy > H + radius) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sprite(color), p.sx - radius, p.sy - radius, radius * 2, radius * 2);
    }
    const off = (n) => dim && n.chapter && n.chapter !== dim;

    function drawDisk(front) { // the half of the disk behind the hole, or the half in front of it
      ctx.fillStyle = '#ffffff';
      for (const d of disk) {
        const p = project({ x: Math.cos(d.a) * d.r, y: d.y, z: Math.sin(d.a) * d.r });
        if ((p.z < core.p.z) !== front) continue;
        const toward = 0.55 + 0.45 * Math.sin(d.a + yaw); // brighter on the side turning toward you
        ctx.globalAlpha = Math.min(1, (0.3 + 0.7 * toward) * (1.25 - d.r / 230));
        ctx.fillStyle = d.c; const s = d.s * p.k * 1.5;
        ctx.fillRect(p.sx, p.sy, s, s);
      }
    }
    function ringBand(front) { // a smooth glow under the particles so the disk reads as one bright ring
      for (const R of [80, 120, 170]) {
        ctx.lineWidth = (R === 120 ? 26 : 14) * core.p.k; ctx.strokeStyle = R === 80 ? '#f3ecff' : '#9b7cff'; ctx.globalAlpha = R === 80 ? 0.16 : R === 120 ? 0.1 : 0.05;
        ctx.beginPath(); let on = false;
        for (let i = 0; i <= 96; i++) {
          const a = i / 96 * Math.PI * 2, q = project({ x: Math.cos(a) * R, y: 0, z: Math.sin(a) * R });
          if ((q.z < core.p.z) === front) { on ? ctx.lineTo(q.sx, q.sy) : ctx.moveTo(q.sx, q.sy); on = true; } else on = false;
        }
        ctx.stroke();
      }
    }
    function blackHole(t) {
      const c = core.p, rh = 48 * c.k;
      glow(c, '#7c4dff', rh * 7, 0.45); glow(c, '#c4b5fd', rh * 3.6, 0.4);
      ringBand(false);
      drawDisk(false);
      ctx.globalCompositeOperation = 'source-over'; // the event horizon swallows the light behind it
      const g = ctx.createRadialGradient(c.sx, c.sy, rh * 0.6, c.sx, c.sy, rh * 1.25);
      g.addColorStop(0, '#000000'); g.addColorStop(0.75, '#000000'); g.addColorStop(1, '#00000000');
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.sx, c.sy, rh * 1.25, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = Math.max(1, 1.8 * c.k); ctx.strokeStyle = '#f1eaff'; ctx.globalAlpha = 0.85; // photon ring
      ctx.beginPath(); ctx.arc(c.sx, c.sy, rh * 1.02, 0, 7); ctx.stroke();
      // the far side of the disk, bent over the top (and faintly under) the hole by gravity
      for (const [rx, ry, w, al, top] of [[1.25, 1.12, 5, 0.5, 1], [1.7, 1.2, 9, 0.28, 1], [2.3, 1.3, 14, 0.12, 1], [1.2, 1.08, 3, 0.25, 0], [1.6, 1.15, 6, 0.1, 0]]) {
        ctx.lineWidth = w * c.k; ctx.globalAlpha = al; ctx.strokeStyle = top ? '#e4d9ff' : '#b79cff';
        ctx.beginPath(); ctx.ellipse(c.sx, c.sy, rh * rx, rh * ry, 0, top ? Math.PI : 0, top ? Math.PI * 2 : Math.PI); ctx.stroke();
      }
      drawDisk(true);
      ringBand(true);
      if (!still) { const beat = 1 + 0.06 * Math.sin(t / 700); glow(c, '#ffffff', rh * 0.9 * beat, 0.12); }
    }

    function frame(t) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      if (!W || !H) return;
      const dt = Math.min(50, t - (last || t)); last = t;
      fpsN++; if (t - fpsT > 1000) { opts.onFps && opts.onFps(Math.round(fpsN * 1000 / (t - fpsT))); fpsN = 0; fpsT = t; }
      if (!paused) { clock += dt; if (!ptrs.size) yaw += 0.00045 * dt / 16; for (const d of disk) d.a += d.w * 0.012 * dt / 16; }
      for (const k of ['x', 'y', 'z']) cam[k] += (camT[k] - cam[k]) * 0.07;
      zoom += (zoomT - zoom) * 0.08;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const s = Math.max(W / bg.width, H / bg.height) * 1.12, bw = bg.width * s, bh = bg.height * s; // slight parallax as it turns
      ctx.drawImage(bg, (W - bw) / 2 + Math.sin(yaw) * (bw - W) * 0.45, (H - bh) / 2 + Math.sin(pitch) * (bh - H) * 0.3, bw, bh);
      ctx.globalCompositeOperation = 'lighter'; // overlapping light adds up, which is what makes it glow

      ctx.fillStyle = '#d7dcff';
      for (const d of dust) { const p = project(d); ctx.globalAlpha = d.a * fade(p.z); const sz = d.s * p.k + 0.3; ctx.fillRect(p.sx, p.sy, sz, sz); }

      core.p = project(core);
      for (const n of nodes) n.p = project(n);
      const orbit = clock * 0.00004;
      for (const a of agents) { const ang = a.slot + orbit; a.x = Math.cos(ang) * a.ring; a.z = Math.sin(ang) * a.ring; a.y = a.lift + Math.sin(ang * 2) * 8; a.p = project(a); }
      const sel = selected && (byId.get(selected) || agents.find(a => a.id === selected));

      for (const h of hubs) glow(h.p, h.color, 170 * h.p.k, (off(h) ? 0.03 : 0.11) * fade(h.p.z)); // a cloud behind each chapter

      if (showLinks) { // the web: one path per style keeps a thousand lines cheap
        const line = (list, style, width, alpha) => {
          if (!list.length) return;
          ctx.strokeStyle = style; ctx.lineWidth = width; ctx.globalAlpha = alpha; ctx.beginPath();
          for (const e of list) { ctx.moveTo(e.a.p.sx, e.a.p.sy); ctx.lineTo(e.b.p.sx, e.b.p.sy); }
          ctx.stroke();
        };
        if (!groups || groups.dim !== dim) { // regroup only when the focused chapter changes, not every frame
          const live = edges.filter(e => !(off(e.a) && off(e.b)));
          groups = { dim, idea: live.filter(e => e.idea), inner: live.filter(e => !e.idea && !e.cross), cross: live.filter(e => e.cross) };
        }
        if (zoom > 1.3 || dim) line(groups.idea, '#e6e0ff', 0.5, 0.11); // thousands of short lines: only once you zoom in
        line(groups.inner, '#d9d2ff', 0.7, 0.2);
        line(groups.cross, '#c7b8ff', 0.6, 0.12);
        line(agentEdges.filter(e => !off(e.b)), '#b79cff', 0.6, 0.1);
        if (sel) line(edges.filter(e => e.a === sel || e.b === sel).concat(agentEdges.filter(e => e.a === sel)), '#ffffff', 1.3, 0.8);
      }

      for (const sg of signals) { // light travelling along the links
        if (!paused) { sg.u += sg.v * dt / 16; if (sg.u > 1) { sg.u = 0; sg.e = Math.floor(Math.random() * edges.length); } }
        const e = edges[sg.e]; if (!e || (off(e.a) && off(e.b))) continue;
        glow({ sx: e.a.p.sx + (e.b.p.sx - e.a.p.sx) * sg.u, sy: e.a.p.sy + (e.b.p.sy - e.a.p.sy) * sg.u }, e.b.color || '#ffffff', 4.5 * Math.max(0.6, (e.a.p.k + e.b.p.k) / 2), 0.7 * Math.sin(Math.PI * sg.u));
      }

      const behind = nodes.filter(n => n.p.z > core.p.z), front = nodes.filter(n => n.p.z <= core.p.z);
      const drawNodes = (list) => {
        for (const n of list) {
          const tw = still ? 1 : 0.8 + 0.2 * Math.sin(t / 650 + n.tw), f = fade(n.p.z) * (off(n) ? 0.15 : 1), hot = n === sel || n === hover;
          const r = n.size * n.p.k * (hot ? 1.8 : 1);
          if (n.kind === 'idea' && !hot && r < 1.1) { ctx.globalAlpha = 0.7 * tw * f; ctx.fillStyle = n.color; ctx.fillRect(n.p.sx - 1, n.p.sy - 1, 2, 2); continue; } // tiny sparks: a dot is enough
          glow(n.p, n.color, r * (n.kind === 'idea' ? 4 : 5.5), (n.kind === 'idea' ? 0.6 : 0.9) * tw * f);
          if (n.kind !== 'idea' || hot) glow(n.p, '#ffffff', r * 1.7, (hot ? 1 : 0.85) * f);
        }
      };
      drawNodes(behind);
      blackHole(t);
      drawNodes(front);

      for (const a of agents) { // the team, orbiting the core
        const busy = pulses.some(p => p.agentId === a.id), r = (a === sel || a === hover || busy ? 34 : 24) * a.p.k;
        glow(a.p, a.color || '#ffffff', r * 1.3, 0.55 * fade(a.p.z));
        ctx.globalAlpha = 0.95 * fade(a.p.z); ctx.drawImage(flare(), a.p.sx - r, a.p.sy - r, r * 2, r * 2);
      }

      for (const p of pulses) if (!p.t0) p.t0 = t;
      pulses = pulses.filter(p => t - p.t0 < 3200);
      for (const p of pulses) { // an agent reading a page: a beam from the agent, then a flare on the page
        const n = byId.get(p.id); if (!n) continue;
        const from = (agents.find(a => a.id === p.agentId) || core).p, u = (t - p.t0) / 3200, fly = Math.min(1, u / 0.3);
        if (fly < 1) {
          ctx.strokeStyle = p.color || '#fff'; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(from.sx, from.sy);
          ctx.lineTo(from.sx + (n.p.sx - from.sx) * fly, from.sy + (n.p.sy - from.sy) * fly); ctx.stroke();
          glow({ sx: from.sx + (n.p.sx - from.sx) * fly, sy: from.sy + (n.p.sy - from.sy) * fly }, p.color || '#ffffff', 12, 1);
        } else {
          const v = (u - 0.3) / 0.7;
          glow(n.p, p.color || '#ffffff', 16 + v * 60, 1 - v);
          ctx.strokeStyle = p.color || '#ffffff'; ctx.lineWidth = 2; ctx.globalAlpha = 1 - v;
          ctx.beginPath(); ctx.arc(n.p.sx, n.p.sy, 8 + v * 50, 0, 7); ctx.stroke();
        }
      }

      // labels
      ctx.globalCompositeOperation = 'source-over'; ctx.textAlign = 'center';
      const font = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
      for (const p of pulses) {
        const n = byId.get(p.id); if (!n || !p.label) continue;
        const u = (t - p.t0) / 3200; if (u < 0.3) continue;
        ctx.globalAlpha = 1 - (u - 0.3) / 0.7; ctx.font = '700 12.5px ' + font; ctx.fillStyle = p.color || '#fff';
        ctx.fillText(p.label + ' is reading', n.p.sx, n.p.sy - 20 - u * 14);
      }
      const placed = [];
      const text = (str, x, y, f, fill, force) => {
        ctx.font = f; const w = ctx.measureText(str).width, box = [x - w / 2 - 2, y - 11, x + w / 2 + 2, y + 3];
        if (!force && placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return false; // never stack labels
        placed.push(box); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = '#05040bcc'; ctx.fillStyle = fill; ctx.strokeText(str, x, y); ctx.fillText(str, x, y); return true;
      };
      const label = (n, big, force) => {
        const y = n.p.sy + n.size * n.p.k * 2.2 + 14, str = n.kind === 'idea' ? n.title.slice(0, 70) + (n.title.length > 70 ? '…' : '') : n.title.slice(0, 46);
        ctx.globalAlpha = Math.min(1, fade(n.p.z) * (off(n) ? 0.25 : 1) + (big ? 0.35 : 0));
        if (text(str, n.p.sx, y, (big ? '700 13.5px ' : '12px ') + font, big ? '#f4f1ff' : '#b4b0cc', force) && n.isIndex && n.ideas) text(n.ideas + ' ideas', n.p.sx, y + 15, '11.5px ' + font, '#8f8aa8', true);
      };
      if (sel && sel.p && byId.has(sel.id)) label(sel, true, true);
      if (hover && hover !== sel && byId.has(hover.id)) label(hover, true, true);
      ctx.globalAlpha = 0.9;
      text('The core', core.p.sx, core.p.sy + 62 * core.p.k + 26, '600 13px ' + font, '#e9e4ff', true);
      for (const h of hubs.slice().sort((a, b) => a.p.z - b.p.z)) if (h !== sel && h !== hover && !off(h)) label(h, true); // nearest first
      for (const a of agents) { ctx.globalAlpha = 0.85 * fade(a.p.z); text(a.name, a.p.sx, a.p.sy + 18 * a.p.k + 12, (a === hover ? '700 ' : '') + '11.5px ' + font, a === hover ? '#ffffff' : '#a9a5c4'); }
      if (zoom > 1.7) for (const n of nodes) if (n.kind !== 'idea' && !n.isIndex && n !== sel && n !== hover && !off(n)) label(n, false);
      ctx.globalAlpha = 1;
    }

    function pick(x, y) {
      let best = null, bd = lastTouch ? 26 : 15;
      for (const a of agents) { if (!a.p) continue; const d = Math.hypot(a.p.sx - x, a.p.sy - y) - 6; if (d < bd) { bd = d; best = a; } }
      for (const n of nodes) { if (!n.p) continue; const d = Math.hypot(n.p.sx - x, n.p.sy - y) - (n.kind === 'idea' ? 0 : n.isIndex ? 8 : 4); if (d < bd) { bd = d; best = n; } }
      return best;
    }
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pos(e)); moved = 0; down = pos(e); lastTouch = e.pointerType === 'touch'; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    canvas.addEventListener('pointermove', e => {
      const [x, y] = pos(e);
      if (!ptrs.has(e.pointerId)) { hover = pick(x, y); canvas.style.cursor = hover ? 'pointer' : 'grab'; return; }
      const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [x, y]);
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomT = zoom = Math.min(6, Math.max(0.4, zoom * d / pinch)); pinch = d; moved = 99; return;
      }
      const dx = x - prev[0], dy = y - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
      yaw += dx * 0.006; pitch = Math.min(1.45, Math.max(-1.45, pitch + dy * 0.006));
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      const [x, y] = pos(e); ptrs.delete(e.pointerId); pinch = 0;
      if (moved < 99 && Math.hypot(x - down[0], y - down[1]) < (lastTouch ? 12 : 5) && e.type === 'pointerup') {
        const n = pick(x, y);
        if (n && !byId.has(n.id)) { selected = n.id; opts.onAgent && opts.onAgent(n.id); return; } // an agent
        if (n && n.virtual) { api.flyTo(n.chapter); return; }
        selected = n ? n.id : null;
        if (n) { camT.x = n.x * 0.6; camT.y = n.y * 0.6; camT.z = n.z * 0.6; zoomT = Math.max(zoomT, 1.6); }
        opts.onSelect && opts.onSelect(n ? (n.kind === 'idea' ? n.parent : n.id) : null, n && n.kind === 'idea' ? n.index : null);
      }
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { hover = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoomT = Math.min(6, Math.max(0.4, zoomT * (e.deltaY < 0 ? 1.12 : 0.89))); }, { passive: false });

    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
    raf = requestAnimationFrame(frame);

    const api = {
      setData, setAgents,
      select(id) { selected = id; },
      pulse(id, color, label, agentId) {
        if (!byId.has(id)) return; pulses.push({ id, color, label, agentId, t0: 0 });
        if (watch) { const n = byId.get(id); camT.x = n.x * 0.7; camT.y = n.y * 0.7; camT.z = n.z * 0.7; zoomT = 1.8; }
      },
      focus(chapter) { dim = dim === chapter ? null : chapter; return dim; },
      flyTo(target) { // a chapter id or a node id
        const n = byId.get(target) || hubs.find(h => h.chapter === target); if (!n) return;
        camT.x = n.x * 0.75; camT.y = n.y * 0.75; camT.z = n.z * 0.75; zoomT = n.kind === 'idea' ? 3 : n.isIndex ? 2 : 2.6;
        if (!n.isIndex) selected = n.id;
      },
      reset() { camT.x = camT.y = camT.z = 0; zoomT = 1.2; selected = null; dim = null; },
      zoomBy(f) { zoomT = Math.min(6, Math.max(0.4, zoomT * f)); },
      toggleLinks() { return (showLinks = !showLinks); },
      togglePause() { return (paused = !paused); },
      setWatch(on) { watch = on; },
      chapters() { return hubs.map(h => ({ id: h.chapter, color: h.color, name: h.chapterName || h.title, ideas: h.ideas })).sort((a, b) => a.name.localeCompare(b.name)); },
      nodes() { return nodes.filter(n => !n.virtual).map(n => ({ id: n.id, title: n.title, kind: n.kind, parent: n.parent, index: n.index, chapter: n.chapter, chapterName: n.chapterName })); },
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); },
    };
    return api;
  };
})();
