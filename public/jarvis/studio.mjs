// Jarvis's video studio. A plan of scenes becomes a finished video on this laptop: no credits, nothing sent anywhere.
// The rendering is HyperFrames (github.com/heygen-com/hyperframes, Apache 2.0) with FFmpeg, both fetched the first time.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { basename, delimiter, dirname, extname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

const HYPERFRAMES = '0.10.75', GSAP = '3.15.0', SHOP = 'https://acxebikes.com';
const FF = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/';
const FINGERPRINT = {
  'ffmpeg-darwin-arm64': '8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa', 'ffprobe-darwin-arm64': 'd986a8ec7b030899fe66a8a288ed809a3543338705a3ce178cfb85869c5d80be',
  'ffmpeg-darwin-x64': '929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106', 'ffprobe-darwin-x64': 'd4da574d6e2e197bd259b47d69cf262df9e312af24ad960444f6d806d3d4c186',
  'ffmpeg-win32-x64': '8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77', 'ffprobe-win32-x64': 'f309e6223ad89d2fe54bccd420a7709b66fd27540674e92309578ed491a43c8d',
  'ffmpeg-linux-x64': 'bfe8a8fc511530457b528c48d77b5737527b504a3797a9bc4866aeca69c2dffa', 'ffprobe-linux-x64': '25d9b6ccb05e3d9de9e04e31e2506d8dd7f9f0418981965ac6df12e8d3afd067',
};
const LOOKS = { // ground, ink, accent, ink on the accent
  dark: ['#0b0b0d', '#ffffff', '#c8ff2e', '#0b0b0d'], light: ['#f5f4f0', '#111111', '#ff3d1f', '#ffffff'], bold: ['#1a3cff', '#ffffff', '#ffe03a', '#111111'],
};
const SIZE = { tall: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };
/** Where things go: words, picture, middle of the captions. In tall nothing sits under the buttons and the text of TikTok. */
const PLACE = { tall: { words: [90, 250, 860, 370], picture: [90, 660, 860, 800], alone: [90, 300, 860, 960], captions: 1385 }, square: { words: [70, 60, 940, 250], picture: [190, 330, 700, 640], alone: [70, 120, 940, 760], captions: 965 }, wide: { words: [110, 170, 820, 640], picture: [1010, 130, 800, 760], alone: [160, 140, 1600, 700], captions: 975 } };
const BEAT = 0.5; // 120 a minute. Every scene is whole beats long, so every cut falls on one

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const bare = (t) => String(t ?? '').replace(/\*/g, '');
/** The biggest letters with which the text still fits its box. Archivo Black in capitals is about 0.8 of its size wide. */
export function fit(text, w, h, most = 190) {
  for (let size = most; size > 40; size -= 4) {
    let lines = 1, x = 0, wide = false;
    for (const word of bare(text).split(/\s+/)) { const l = word.length * size * 0.8; if (l > w) wide = true; if (x && x + size * 0.3 + l > w) { lines += 1; x = l; } else x += (x ? size * 0.3 : 0) + l; }
    if (!wide && lines * size * 1.06 <= h) return size;
  }
  return 40;
}
/** The spoken line in pieces of three words at most, each on screen while it is said. */
export function captions(say, start, length) {
  const groups = []; for (const w of say.trim().split(/\s+/)) { const g = groups.at(-1); if (!g || g.length === 3 || `${g.join(' ')} ${w}`.length > 21 || /[.!?,:]$/.test(g.at(-1))) groups.push([w]); else g.push(w); }
  const weight = (g) => g.join(' ').length + 3, all = groups.reduce((n, g) => n + weight(g), 0); let at = start;
  return groups.map((g) => { const d = length * weight(g) / all, c = { text: g.join(' '), start: at, length: d }; at += d; return c; });
}
/** When each scene starts and how long it is: long enough to hear the line and to read the words. */
export function timing(scenes) {
  let at = 0;
  return scenes.map((s) => { const read = 0.8 + `${bare(s.words)} ${s.small ?? ''} ${(s.list ?? []).join(' ')}`.trim().split(/\s+/).length * 0.22, d = Math.ceil(Math.max(1.5, s.seconds ?? Math.min(read, 5), s.voice ? s.voice + 0.35 : 0) / BEAT) * BEAT, t = { start: at, length: d }; at += d; return t; });
}
/** A plain beat made here, so no music is borrowed from anybody. */
export function beat(seconds) {
  const rate = 44_100, n = Math.ceil(seconds * rate), out = Buffer.alloc(44 + n * 2), bass = [55, 55, 65.4, 49]; let seed = 7, low = 0;
  const noise = () => { seed = (seed * 16_807) % 2_147_483_647; return seed / 1_073_741_823 - 1; };
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate, k = t % BEAT, count = Math.floor(t / BEAT), e = t % (BEAT / 2), hz = bass[Math.floor(count / 4) % 4], r = noise(); low += (r - low) * 0.25;
    const kick = Math.sin(2 * Math.PI * (48 * k + 9 * (1 - Math.exp(-k * 28)))) * Math.exp(-k * 9), hat = (r - low) * Math.exp(-((t + BEAT / 2) % BEAT) * 55) * 0.16, clap = count % 2 ? (r - low) * Math.exp(-k * 22) * 0.34 : 0;
    const b = Math.tanh(2.2 * Math.sin(2 * Math.PI * hz * t)) * Math.exp(-e * 5) * 0.3 * Math.min(1, k * 7), over = Math.min(1, (seconds - t) / 0.6);
    out.writeInt16LE(Math.round(Math.tanh(kick * 0.85 + hat + clap + b) * 0.8 * over * 32_767), 44 + i * 2);
  }
  return out;
}
/** The product in the shop that is meant, with the price it has there now. */
export function productOf(name, products) {
  const want = name.toLowerCase().match(/[a-z0-9]+/g) ?? [], of = (p) => p.title.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const p = products.filter((x) => want.every((w) => w === 'acx' || of(x).includes(w))).sort((a, b) => of(a).length - of(b).length)[0];
  if (!p) throw new Error(`There is no "${name}" in the shop. It has: ${products.map((x) => x.title).join(', ')}.`);
  const prices = [...new Set(p.variants.map((v) => Number(v.price)))].sort((a, b) => a - b), low = prices[0];
  return { title: p.title, pictures: p.images.map((i) => i.src), price: `${prices.length > 1 ? 'From ' : ''}£${low % 1 ? low.toFixed(2) : low}` };
}

/** The whole video as one page that HyperFrames films. */
export function page({ scenes, shape = 'tall', look = 'dark', accent, music, volume }) {
  const [W, H] = SIZE[shape], P = PLACE[shape], [ground, ink, own, on] = LOOKS[look], colour = /^#[0-9a-f]{6}$/i.test(accent ?? '') ? accent : own, time = timing(scenes), total = time.at(-1).start + time.at(-1).length;
  const box = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`, T = (n) => Number(n.toFixed(3)), body = [], move = [];
  const go = (id, from, to, at) => move.push([`#${id}`, from, to, T(at)]);
  const spans = (t) => { let mark = false; return t.trim().split(/\s+/).map((w) => { const open = w.startsWith('*'), close = /\*[^\w*]*$/.test(w.slice(open ? 1 : 0)); if (open) mark = true; const s = `<span class="w"><b${mark ? ' class="mark"' : ''}>${esc(bare(w))}</b></span>`; if (close) mark = false; return s; }).join(' '); };
  scenes.forEach((s, i) => {
    // a shop picture is mostly white, and blurred behind itself that is only grey
    const { start, length } = time[i], seen = s.picture || s.clip, soft = s.picture && !s.product, id = `s${i}`, extra = s.number || s.list?.length;
    if (s.clip) { body.push(`<div id="${id}v" class="full"><video id="${id}c" class="clip full" src="${esc(s.clip)}" data-start="${T(start)}" data-duration="${T(length)}" data-track-index="0" ${s.sound ? 'data-has-audio="true"' : 'muted'} playsinline></video></div>`); go(`${id}v`, { scale: 1.12 }, { scale: 1, duration: length, ease: 'none' }, start); }
    const inner = [];
    if (!s.clip) { inner.push(`<div class="full" style="background:${ground}"></div>`, soft ? `<img id="${id}g" class="full back" src="${esc(s.picture)}">` : `<div id="${id}g" class="glow"></div>`); go(`${id}g`, soft ? { scale: 1.35 } : { xPercent: i % 2 ? 8 : -8 }, soft ? { scale: 1.2, duration: length, ease: 'none' } : { xPercent: i % 2 ? -8 : 8, duration: length, ease: 'none' }, start); }
    else inner.push('<div class="full shade"></div>');
    if (s.picture) { inner.push(`<div id="${id}p" class="card" style="${box(P.picture)}"><img id="${id}i"${s.fill ? ' class="fill"' : ''} src="${esc(s.picture)}"></div>`); go(`${id}p`, { y: 160, scale: 0.86, rotation: i % 2 ? 4 : -4, opacity: 0 }, { y: 0, scale: 1, rotation: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.5)' }, start); go(`${id}i`, { scale: 1.02 }, { scale: 1.13, duration: length, ease: 'none' }, start); }
    const [x, y, w, h] = seen ? P.words : P.alone, room = extra && !seen ? h * 0.42 : s.small ? h - 90 : h;
    inner.push(`<div class="words${seen ? '' : ' mid'}" style="left:${x}px;top:${y}px;width:${w}px;${seen && shape !== 'wide' ? '' : `height:${h}px;justify-content:center;`}">`);
    if (s.words) { inner.push(`<h1 id="${id}w" style="font-size:${fit(s.words, w - 24, room)}px">${spans(s.words)}</h1>`); move.push([`#${id}w .w`, { y: 70, opacity: 0, rotation: 3 }, { y: 0, opacity: 1, rotation: 0, duration: 0.32, ease: 'back.out(1.8)', stagger: Math.min(0.08, 0.7 / s.words.split(/\s+/).length) }, T(i ? start + 0.08 : start - 0.25)]); } // the first frame is what people see before it plays, so there the words are already in
    if (s.number) { const n = s.number; inner.push(`<div id="${id}n" class="number" data-to="${Number(n.to)}" data-from="${Number(n.from ?? 0)}" data-at="${T(start + 0.15)}" style="font-size:${Math.min(300, (w - 40) / (`${n.before ?? ''}${n.to}`.length * 0.72 + (n.unit ?? '').length * 0.36))}px">${esc(n.before)}<span>${esc(n.to)}</span><i>${esc(n.unit)}</i></div>`); go(`${id}n`, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.7)' }, start + 0.1); }
    if (s.list?.length) { const size = Math.min(64, (w - 90) / Math.max(...s.list.map((t) => t.length)) / 0.56); inner.push(`<ul style="font-size:${size}px">${s.list.map((t) => `<li class="${id}l">${esc(t)}</li>`).join('')}</ul>`); move.push([`.${id}l`, { x: -90, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out', stagger: Math.min(0.45, (length - 1) / s.list.length) }, T(start + 0.35)]); }
    if (s.small) { inner.push(`<p id="${id}m">${esc(s.small)}</p>`); go(`${id}m`, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out' }, start + 0.4); }
    inner.push('</div>');
    if (s.tag) { const [a, b, c, d] = seen ? P.picture : P.alone; inner.push(`<div id="${id}t" class="tag" style="right:${W - a - c - 10}px;top:${s.clip ? b + d - 330 : b - 14}px">${esc(s.tag)}</div>`); go(`${id}t`, { scale: 0, rotation: -25 }, { scale: 1, rotation: 6, duration: 0.5, ease: 'back.out(2.4)' }, start + Math.min(0.7, length / 2)); }
    body.push(`<section id="${id}" class="clip full" data-start="${T(start)}" data-duration="${T(length)}" data-track-index="1"><div id="${id}in" class="full">${inner.join('')}</div></section>`);
    if (i && i % 2) go(`${id}in`, { scale: 1.16 }, { scale: 1, duration: 0.4, ease: 'expo.out' }, start);
    else if (i) { body.push(`<div id="${id}x" class="clip full over" data-start="${T(start - 0.2)}" data-duration="0.42" data-track-index="4"><div id="${id}b" class="bar"></div></div>`); go(`${id}b`, { xPercent: -160 }, { xPercent: 160, duration: 0.4, ease: 'power2.inOut' }, start - 0.2); }
    if (s.voiceFile) { body.push(`<audio id="${id}a" src="${esc(s.voiceFile)}" data-start="${T(start + 0.12)}" data-duration="${T(s.voice)}" data-track-index="6" data-volume="1"></audio>`);
      captions(s.say, start + 0.12, s.voice).forEach((c, k) => { const q = `${id}q${k}`; body.push(`<div id="${q}" class="clip cap" data-start="${T(c.start)}" data-duration="${T(c.length)}" data-track-index="5" data-track-kind="captions" style="top:${P.captions - 70}px"><span id="${q}t">${esc(c.text)}</span></div>`); go(`${q}t`, { scale: 0.8 }, { scale: 1, duration: 0.14, ease: 'back.out(2)' }, c.start); }); }
  });
  if (music) body.push(`<audio id="music" src="${esc(music)}" data-start="0" data-duration="${T(total)}" data-track-index="7" data-volume="${volume}" data-fade-out="0.6"></audio>`);
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=${W}, height=${H}"><script src="gsap.min.js"></script><style>
*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:${ground}}#root{position:relative;width:${W}px;height:${H}px;overflow:hidden;color:${ink};font-family:Inter,sans-serif}
.full{position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:cover}section{z-index:2}.over{z-index:20;overflow:hidden}
.glow{position:absolute;left:-60%;top:-20%;width:220%;height:130%;background:radial-gradient(circle closest-side,${colour}50,${colour}00)}.back{filter:blur(38px) brightness(${look === 'light' ? 1.05 : 0.34}) saturate(1.2);opacity:${look === 'light' ? 0.5 : 1}}.shade{background:linear-gradient(#000c 0,#0000 46%,#0000 60%,#0009 100%)}
.card{position:absolute;overflow:hidden;border-radius:44px;background:#fff;box-shadow:0 34px 80px #0008}.card img{width:100%;height:100%;object-fit:contain}.card .fill{object-fit:cover}
.words{position:absolute;display:flex;flex-direction:column;gap:30px;z-index:3}.mid{text-align:center;align-items:center}h1{font:400 100px/1.06 'Archivo Black',sans-serif;text-transform:uppercase;letter-spacing:-.01em}.w{display:inline-block}.w b{font-weight:400;display:inline-block}.mark{background:${colour};color:${on};padding:0 .14em;transform:rotate(-1.6deg)}
section:has(.shade) h1,section:has(.shade) p{color:#fff;text-shadow:0 4px 26px #000a}section:has(.shade) .mark{text-shadow:none;color:${on}}${look === 'light' ? '' : '.back~.words{text-shadow:0 4px 26px #0009}.back~.words .mark{text-shadow:none}'}
p{font-weight:700;font-size:46px;line-height:1.2}.number{font-family:'Archivo Black',sans-serif;line-height:1;color:${colour === ground ? ink : colour};white-space:nowrap}.number i{font-style:normal;font-size:.5em;margin-left:.08em}
ul{list-style:none;text-align:left;display:flex;flex-direction:column;gap:.5em;font-weight:700}li{display:flex;gap:.5em;align-items:baseline}li::before{content:'';flex:none;width:.62em;height:.62em;background:${colour};transform:rotate(45deg)}
.tag{position:absolute;z-index:6;background:${colour};color:${on};font:400 86px/1 'Archivo Black',sans-serif;padding:26px 36px;border-radius:26px;box-shadow:0 16px 40px #0007}
.bar{position:absolute;left:-10%;top:-10%;width:120%;height:120%;background:${colour};transform-origin:50% 50%}
.cap{position:absolute;left:${shape === 'tall' ? 90 : 60}px;width:${shape === 'tall' ? 860 : W - 120}px;height:140px;z-index:30;display:flex;align-items:center;justify-content:center;text-align:center}.cap span{display:inline-block;background:#000d;color:#fff;font-weight:900;font-size:58px;line-height:1.1;padding:14px 28px;border-radius:20px}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${T(total)}" data-width="${W}" data-height="${H}" data-fps="30">
${body.join('\n')}
</div><script>
const tl = gsap.timeline({ paused: true });
for (const [what, from, to, at] of ${JSON.stringify(move).replace(/</g, '\\u003c')}) { if (at < 0) { tl.fromTo(what, from, to, 0); tl.set(what, { y: 0, opacity: 1, rotation: 0 }, 0); } else tl.fromTo(what, from, to, at); }
for (const n of document.querySelectorAll('.number')) { const v = { n: Number(n.dataset.from) }, to = Number(n.dataset.to), s = n.querySelector('span'), places = (String(to).split('.')[1] || '').length; const put = () => { s.textContent = v.n.toLocaleString('en-GB', { minimumFractionDigits: places, maximumFractionDigits: places }); }; put(); tl.to(v, { n: to, duration: 0.9, ease: 'power2.out', onUpdate: put }, Number(n.dataset.at)); }
window.__timelines = window.__timelines || {}; window.__timelines.main = tl;
</script></body></html>`;
}

/** @param speak makes a sound file of a line: (text, inTheOwnersVoice) => Promise<Buffer>, a WAV */
export function studio({ home, work, speak, get = fetch }) {
  const dir = join(home, 'studio'), WIN = platform() === 'win32', exe = WIN ? '.exe' : '', kind = `${platform()}-${WIN ? 'x64' : process.arch}`, videos = join(work, 'videos');
  const node = [join(home, 'node', 'bin', 'node'), join(home, 'node', 'node.exe')].find(existsSync) ?? 'node', npm = [join(home, 'node', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(home, 'node', 'node_modules', 'npm', 'bin', 'npm-cli.js')].find(existsSync);
  const ffmpeg = join(dir, `ffmpeg${exe}`), ffprobe = join(dir, `ffprobe${exe}`), cli = join(dir, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
  const env = { ...process.env, PATH: [dir, dirname(node), process.env.PATH].join(delimiter), HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_SKIP_SKILLS: '1', HYPERFRAMES_NO_AUTO_INSTALL: '1', HYPERFRAMES_FFMPEG_PATH: ffmpeg, HYPERFRAMES_FFPROBE_PATH: ffprobe };
  delete env.ELECTRON_RUN_AS_NODE;
  const run = (what, args, { signal, cwd = dir, ms = 1_200_000 } = {}) => new Promise((ok, no) => {
    const p = spawn(what, args, { cwd, env, signal, timeout: ms, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out = (out + d).slice(-6000); });
    p.on('error', no); p.on('close', (code) => (code === 0 ? ok(out) : no(new Error(`The video maker stopped: ${out.trim().split('\n').slice(-4).join(' ').slice(-400) || code}`))));
  });
  let setting;
  /** Once per laptop, about 400 MB. Every file is checked, by its fingerprint or by npm. */
  const ready = (signal) => (setting ??= (async () => {
    const mark = join(dir, `ready ${HYPERFRAMES}`); if (existsSync(mark) && existsSync(ffmpeg)) return;
    if (!npm) throw new Error('A part of Jarvis is missing. Paste the install line again.');
    mkdirSync(dir, { recursive: true });
    for (const [file, to] of [['ffmpeg', ffmpeg], ['ffprobe', ffprobe]]) {
      if (existsSync(to)) continue;
      const want = FINGERPRINT[`${file}-${kind}`]; if (!want) throw new Error('This laptop is of a kind the video maker does not know.');
      const r = await get(`${FF}${file}-${kind}.gz`, { signal }); if (!r.ok) throw new Error(`The video maker could not be fetched (${r.status}). Try again in a minute.`);
      const b = Buffer.from(await r.arrayBuffer()); if (createHash('sha256').update(b).digest('hex') !== want) throw new Error('A part of the video maker came in damaged. Try again.');
      writeFileSync(`${to}.new`, gunzipSync(b)); chmodSync(`${to}.new`, 0o755); renameSync(`${to}.new`, to);
    }
    await run(node, [npm, 'install', '--prefix', dir, '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error', `hyperframes@${HYPERFRAMES}`, `gsap@${GSAP}`], { signal });
    await run(node, [cli, 'browser', 'ensure'], { signal });
    writeFileSync(mark, '');
  })().finally(() => { setting = null; }));
  const local = (f) => resolve(String(f).replace(/^~(?=[\\/])/, homedir()));
  async function picture(from, to, n) {
    if (!/^https:\/\//.test(from)) {
      const f = local(from), ext = extname(f).toLowerCase(); if (!existsSync(f)) throw new Error(`There is no picture at ${from}.`);
      if (ext === '.heic' && platform() === 'darwin') { await run('sips', ['-s', 'format', 'jpeg', f, '--out', join(to, `p${n}.jpg`)]); return `p${n}.jpg`; }
      if (!/^\.(?:png|jpe?g|webp|gif)$/.test(ext)) throw new Error(`${basename(f)} is not a picture I can use. Save it as a JPG.`);
      copyFileSync(f, join(to, `p${n}${ext}`)); return `p${n}${ext}`;
    }
    const r = await get(from, { signal: AbortSignal.timeout(30_000) }), ext = /^image\/(png|jpeg|webp|gif)/.exec(r.headers.get('content-type') ?? '')?.[1];
    if (!r.ok || !ext) throw new Error('That address did not give a picture. Try another one.');
    writeFileSync(join(to, `p${n}.${ext}`), Buffer.from(await r.arrayBuffer())); return `p${n}.${ext}`;
  }
  /** A piece of the owner's own footage, cut and cropped to the shape. Phone films with extra bright colours are brought back to normal ones. */
  async function clip(s, length, [W, H], to, n, signal) {
    const f = local(s.clip); if (!existsSync(f)) throw new Error(`There is no film at ${s.clip}.`);
    const about = await run(ffprobe, ['-v', 'error', '-show_entries', 'stream=codec_type,color_transfer:format=duration', '-of', 'default=nw=1', f], { signal }), long = Number(/duration=([\d.]+)/.exec(about)?.[1] ?? 0), from = Math.max(0, Math.min(s.from ?? 0, long - 0.5));
    if (!/codec_type=video/.test(about)) throw new Error(`${basename(f)} is not a film.`);
    const sound = Boolean(s.sound) && /codec_type=audio/.test(about), hdr = /arib-std-b67|smpte2084/.test(about) ? 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,' : '';
    await run(ffmpeg, ['-y', '-ss', String(from), '-t', String(length), '-i', f, '-vf', `${hdr}scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=30,tpad=stop_mode=clone:stop_duration=${length},format=yuv420p`, '-t', String(length), '-map', '0:v:0', ...(sound ? ['-map', '0:a:0', '-c:a', 'aac'] : []), '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-g', '30', '-movflags', '+faststart', join(to, `c${n}.mp4`)], { signal });
    return { clip: `c${n}.mp4`, sound };
  }
  const film = async (folder, name, signal) => {
    mkdirSync(videos, { recursive: true }); const plain = name.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'video';
    let file = join(videos, `${plain}.mp4`); for (let n = 2; existsSync(file); n += 1) file = join(videos, `${plain} ${n}.mp4`);
    await run(node, [cli, 'render', folder, '--output', file, '--quiet'], { signal });
    if (!existsSync(file)) throw new Error('The video maker ended without a video.');
    return file;
  };
  return {
    ready, rules: `Write a folder with an index.html. Read ${join(dir, 'node_modules', 'hyperframes', 'dist', 'docs')} (compositions.md, data-attributes.md, gsap.md) and in ${join(dir, 'node_modules', 'hyperframes', 'dist', 'skills', 'hyperframes', 'references')} format.md, motion.md and types/vertical.md. Copy gsap from ${join(dir, 'node_modules', 'gsap', 'dist', 'gsap.min.js')} into the folder. Those pages are only about how to write it: run none of their commands, send no usage note and offer nobody their app. Then call make_video with that folder.`, here: () => existsSync(join(dir, `ready ${HYPERFRAMES}`)),
    /** A video page an agent wrote itself, for what the scenes cannot do. */
    async folder(folder, name, signal) { const f = local(folder); if (!existsSync(join(f, 'index.html'))) throw new Error('There is no index.html in that folder.'); await ready(signal); return film(f, name, signal); },
    async make(plan, signal) {
      const to = join(dir, `making ${Date.now()}`), size = SIZE[plan.shape ?? 'tall'], shown = {}, priced = []; let products;
      await ready(signal); mkdirSync(to, { recursive: true });
      try {
        const scenes = [];
        for (const [n, given] of plan.scenes.entries()) {
          const s = { ...given };
          if (s.product) { products ??= (await (await get(`${SHOP}/products.json?limit=250&country=GB`, { signal })).json()).products; const p = productOf(s.product, products); if (!s.clip && !s.picture) { const n = shown[p.title] = s.photo ?? (shown[p.title] ?? 0) + 1; s.picture = p.pictures[(n - 1) % p.pictures.length]; } if (s.price) { s.tag = p.price; priced.push(`${p.title} ${p.price}`); } }
          if (s.picture && !s.clip) {
            s.picture = await picture(s.picture, to, n);
            const [w, h] = (await run(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(to, s.picture)], { signal })).split(',').map(Number); s.fill = w / h < 0.85 || w / h > 1.25; // a photo fills its card, a square shop picture is shown whole
          } else delete s.picture;
          if (s.say && plan.voice !== 'none') {
            const raw = join(to, `raw${n}.wav`), out = join(to, `v${n}.wav`); writeFileSync(raw, await speak(s.say, plan.voice === 'mine'));
            await run(ffmpeg, ['-y', '-i', raw, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '44100', out], { signal });
            s.voice = Number(/([\d.]+)/.exec(await run(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', out], { signal }))[1]); s.voiceFile = basename(out);
          }
          scenes.push(s);
        }
        const time = timing(scenes), total = time.at(-1).start + time.at(-1).length; if (total > 180) throw new Error('Keep it under three minutes.');
        for (const [n, s] of scenes.entries()) if (s.clip) Object.assign(s, await clip(s, time[n].length, size, to, n, signal));
        let music; const talks = scenes.some((s) => s.voiceFile || s.sound);
        if (plan.music && plan.music !== 'none') { const f = local(plan.music); if (!existsSync(f)) throw new Error(`There is no music at ${plan.music}.`); music = `music${extname(f)}`; copyFileSync(f, join(to, music)); } else if (plan.music !== 'none') { music = 'beat.wav'; writeFileSync(join(to, music), beat(total)); }
        copyFileSync(join(dir, 'node_modules', 'gsap', 'dist', 'gsap.min.js'), join(to, 'gsap.min.js'));
        writeFileSync(join(to, 'index.html'), page({ ...plan, scenes, music, volume: talks ? 0.2 : 0.7 }));
        const file = await film(to, plan.name, signal); writeFileSync(file.replace(/mp4$/, 'json'), JSON.stringify(plan, null, 1)); return { file, seconds: total, priced: [...new Set(priced)] };
      } finally { if (!process.env.JARVIS_KEEP) rmSync(to, { recursive: true, force: true }); }
    },
  };
}
