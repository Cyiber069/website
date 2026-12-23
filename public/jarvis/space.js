// What the owner sees: the two hands and the spark when it opens, a black hole with every memory as a star around it,
// and the same stars as a brain with its nerves or on a timeline. The galaxies are Hubble's own pictures of M51, M101, M74
// and M83 (ESA/Hubble and NASA, CC BY 4.0, cropped and tinted), the sky is NASA's Deep Star Maps 2020 (public domain). Only drawing: what a star means is in page.js.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const COLORS = { me: '#fff1dc', people: '#ffa15e', money: '#4fe3a1', business: '#ffc247', decisions: '#7ea6ff', ideas: '#c48cff', routine: '#58d3ff', taste: '#ff7fb6', chats: '#ff6a3d', knowledge: '#c8957a', other: '#b9b0a4' };
const GROUPS = Object.keys(COLORS);
/** Spots on the arms of the four galaxies, picked where the pictures are bright: x and y from -32000 to 32000. */
const ARMS = new Int16Array(await (await fetch('/arms.bin')).arrayBuffer()), SPOTS = 6000;
/** How much he knows, from 0 to 1, for each group and together. Each memory adds a little less than the one before. */
const ENOUGH = { me: 7, people: 9, money: 9, business: 10, decisions: 12, ideas: 12, routine: 7, taste: 7, chats: 60 };
export function known(stars) {
  const parts = Object.fromEntries(Object.entries(ENOUGH).map(([g, k]) => [g, 1 - Math.exp((-1.6 * stars.filter((s) => s.group === g).length) / k)]));
  return { parts, all: Object.values(parts).reduce((a, b) => a + b, 0) / Object.keys(ENOUGH).length };
}
const GLOW = 0.42, DUST = 26_000, TAU = Math.PI * 2;

/** The same numbers every time, so a memory keeps its place in the sky. */
function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const bell = (r) => (r() + r() + r() + r() - 2) / 1.2;
const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

// ---- Where things are -------------------------------------------------------------------------------------------
const centre = GROUPS.map((g, i) => {
  const a = (i / GROUPS.length) * TAU + 0.35, far = 25 + (i % 3) * 5.5;
  return new THREE.Vector3(Math.cos(a) * far, ((i % 4) - 1.5) * 4.6 + Math.sin(i * 2.1) * 1.6, Math.sin(a) * far);
});
const tilt = GROUPS.map((g, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + Math.sin(i * 1.7) * 0.7, i, Math.cos(i * 2.3) * 0.6)));
/** A spot in the galaxy of a group, on its real arms. */
function inGalaxy(g, r, wide, out) {
  const k = ((g % 4) * SPOTS + Math.floor(r() * SPOTS)) * 2, x = ARMS[k] / 32000, z = ARMS[k + 1] / 32000;
  return out.set(x * wide + bell(r) * 0.06, bell(r) * 0.5 * (1.2 - Math.hypot(x, z)), z * wide + bell(r) * 0.06).applyQuaternion(tilt[g]).add(centre[g]);
}
const spineAt = (t, out) => out.set(0, 3.4 - t * 21, -1.2 + Math.sin(t * 5.2) * 0.9 - t * 0.6);
function brainSkin(r, toward, spread, out) {
  const side = r() < 0.5 ? -1 : 1;
  let u = r() * 2 - 1, a = r() * TAU;
  if (toward) { u = THREE.MathUtils.clamp(toward.u + bell(r) * spread, -1, 1); a = toward.a + bell(r) * spread * 2; }
  const s = Math.sqrt(1 - u * u), x = Math.abs(s * Math.cos(a)), y = u, z = s * Math.sin(a);
  // The folds: bright ridges with dark valleys between them.
  const fold = Math.abs(Math.sin(z * 7.5 + Math.sin(y * 6.3 + x * 3) * 1.7) * Math.cos(y * 6.8 + Math.sin(z * 5.1) * 1.4));
  if (!toward && fold < 0.22 && r() < 0.8) return brainSkin(r, toward, spread, out); // hardly any light in the valleys
  const k = 0.9 + fold * 0.14 - (r() < 0.1 ? r() * 0.3 : 0);
  return out.set(side * (0.34 + x * 3.7 * k), y * 3.5 * k + 7.6 + (y < -0.2 ? 0.5 : 0), z * 4.9 * k);
}
const NERVES = 21;
/** One nerve from the spine out to the side: down and round, thinner to the end. */
function nerve(n, side, t, out, wob) {
  const from = 0.05 + (n / NERVES) * 0.86, reach = Math.sin(Math.pow(from, 0.72) * Math.PI) * 8.6 + 0.8;
  spineAt(from, out);
  const y = out.y, z = out.z;
  return out.set(side * reach * Math.sin(t * 1.62) * (1 - 0.08 * Math.sin(n * 3)), y + Math.sin(t * Math.PI) * 1.2 - t * t * (3.6 + from * 2.4) + Math.sin(t * 9 + n) * 0.16 * wob, z + Math.sin(t * Math.PI) * 2.1 * Math.cos(n * 2.4) + Math.cos(t * 7 + n * 2) * 0.2 * wob);
}
function inBody(r, out) {
  const p = r();
  if (p < 0.56) return brainSkin(r, null, 0, out);
  if (p < 0.6) { const a = r() * TAU, u = r() * 2 - 1, s = Math.sqrt(1 - u * u); return out.set(Math.cos(a) * s * 2.3, u * 1.25 + 4.3 + Math.sin(a * 9) * 0.05, Math.sin(a) * s * 1.5 - 3.2); }
  if (p < 0.71) { const t = Math.floor(r() * 34) / 34 + r() * 0.012; spineAt(t, out); const a = r() * TAU, w = (0.42 - t * 0.26) * (0.6 + r() * 0.5); out.x += Math.cos(a) * w * 1.35; out.z += Math.sin(a) * w; return out; }
  const n = Math.floor(r() * NERVES), side = r() < 0.5 ? -1 : 1, t = Math.pow(r(), 0.8);
  nerve(n, side, t, out, 1);
  if (r() < 0.5) { const b = r() * Math.min(1, t + 0.2); out.y -= b * (0.9 + 0.6 * Math.sin(n * 5 + Math.floor(t * 9) * 3)); out.x += side * b * 0.5 * Math.cos(Math.floor(t * 9) * 4); } // the small branches
  return out;
}

// ---- Shaders ------------------------------------------------------------------------------------------------------
const STAR_V = `attribute vec3 body, line; attribute vec3 tint; attribute float size, seed, group; uniform float uForm, uLine, uTime, uPx, uPick, uShow, uBeat, uDust, uKnown; varying vec3 vC; varying float vA;
void main(){ float f = clamp(uForm * 1.5 - seed * .5, 0., 1.); f = f*f*(3.-2.*f);
  float g = clamp(uLine * 1.5 - seed * .5, 0., 1.); g = g*g*(3.-2.*g); vec3 p = mix(mix(position, body, f), line, g); float s = max(sin(f*3.14159), sin(g*3.14159)); p += s * vec3(sin(seed*40.+uTime), cos(seed*31.), sin(seed*57.)) * 3.2; p *= uShow;
  p += normalize(p + .001) * uBeat * (.12 + .3 * fract(seed * 7.)) * (1. - f) * (1. - g);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  float tw = .72 + .28 * sin(uTime * (1. + seed * 2.4) + seed * 60.);
  float off = uPick < -.5 || abs(uPick - group) < .5 ? 1. : .1;
  float lum = dot(tint, vec3(.4)); vec3 warm = mix(vec3(1.5, .42, .16), vec3(1.25, .98, .74), smoothstep(-3., 7., body.y)) * lum * 2.6; vC = mix(tint, mix(tint * 1.6, warm, .8), f * uDust); 
  // The body is built from the brain down and out to the ends of the nerves, as far as he knows the owner. The rest is only a faint outline.
  float when = clamp((11.3 - body.y) / 33. * .8 + abs(body.x) / 9. * .2 + fract(seed * 91.7) * .1 - .05, 0., 1.), edge = uKnown - when;
  vC *= mix(1., mix(.09, 1., smoothstep(-.012, .012, edge)) + 1.6 * exp(-pow(edge * 34., 2.)) * step(uKnown, .995), f * uDust);
  vA = tw * off * smoothstep(0., .25, uShow) * smoothstep(1., 5., -mv.z);
  gl_PointSize = clamp(size * (1. - f * .25) * uPx * (1. + uBeat * .35) / -mv.z, 1., 90.); }`;
const STAR_F = `varying vec3 vC; varying float vA; uniform float uHard; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float g = pow(1. - d, 2.4); float c = smoothstep(.34, .0, d) * uHard; gl_FragColor = vec4(vC * (g * .75 + c * 1.5) + vec3(c * .7), 1.) * vA; }`;
const HOLE_V = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
// Light is bent on its way past the hole, so the glowing disk behind it shows above and below it.
const HOLE_F = `varying vec3 vW; uniform float uTime, uOn, uGlow, uSpin, uSteps; uniform vec3 uHot, uCold;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return ns(p)*.5 + ns(p*2.1+3.)*.27 + ns(p*4.3+7.)*.15 + ns(p*8.7)*.08; }
vec4 disk(vec3 p, vec3 rd){ float r = length(p.xz); float m = smoothstep(2.35, 3., r) * smoothstep(7.8, 4.2, r); if (m <= 0.) return vec4(0.);
  float a = atan(p.z, p.x), w = uSpin * 5.5 / pow(r, 1.5); vec2 q = vec2(cos(a - w), sin(a - w));
  float n = fb(q * r * 1.1 + vec2(0., r * 2.6)) * .55 + fb(vec2(r * 7., 2.)) * .6 + .16 * sin(r * 21. + fb(q * 3.) * 5.);
  vec3 go = normalize(vec3(-p.z, 0., p.x)); float side = pow(1. + .42 * dot(go, -rd), 2.2);
  float heat = smoothstep(7.4, 2.5, r); vec3 c = mix(uCold, uHot, pow(heat, 1.25)); c = mix(c, vec3(1., .95, .84), pow(heat, 5.) * .8);
  float b = m * (.1 + pow(n, 1.7) * 1.5) * side; return vec4(c * b * (.34 + heat * .62), clamp(b * 1.1, 0., .96)); }
void main(){ vec3 ro = cameraPosition / 1.55, rd = normalize(vW - cameraPosition); float b = dot(ro, rd), c = dot(ro, ro) - 121.; float q = b*b - c; if (q < 0.) discard;
  vec3 p = ro + rd * max(0., -b - sqrt(q)), v = rd; float h2 = dot(cross(p, v), cross(p, v)); vec3 col = vec3(0.); float al = 0., near = 99.; bool in_ = false;
  float T = .1; mat2 R = mat2(cos(T), -sin(T), sin(T), cos(T)); p.xy = R * p.xy; v.xy = R * v.xy;
  for (float i = 0.; i < 150.; i++) { if (i >= uSteps) break; float r2 = dot(p, p), r = sqrt(r2); near = min(near, r); if (r < 1.) { in_ = true; break; } if (r > 11.2 && dot(p, v) > 0.) break;
    float dt = clamp((r - .82) * .17, .025, .5); if (abs(p.y) < .5 && r < 8.5) dt = min(dt, max(.03, abs(p.y) * .7 + .02));
    vec3 o = p; v += -1.5 * h2 * p / (r2 * r2 * r) * dt; p += v * dt;
    if (o.y * p.y < 0.) { vec3 x = mix(o, p, o.y / (o.y - p.y)); vec4 d = disk(x, normalize(v)); col += (1. - al) * d.rgb; al += (1. - al) * d.a; if (al > .97) break; } }
  float ring = exp(-pow((near - 1.52) * 9., 2.)) * (in_ ? 0. : 1.); col += vec3(1., .86, .66) * ring * .55 * (1. - al * .5);
  float edge = length(cross(ro, rd)); float halo = exp(-edge * .75) * .09; col += uHot * halo * (in_ ? 0. : 1.);
  float fade = smoothstep(10.6, 6.5, edge); col *= (.85 + uGlow * 1.5) * fade; if (in_) al = 1.;
  gl_FragColor = vec4(col * uOn, clamp(max(al, 0.), 0., 1.) * uOn * fade); }`;
const HAND_V = `attribute vec3 far; attribute float lum, seed, side; uniform float uT, uBoom, uGap, uPx; varying float vL, vS;
void main(){ float t = clamp((uT - seed * .55) / 1.05, 0., 1.); t = 1. - pow(1. - t, 3.); vec3 home = position; home.x += side * (uGap + (1. - smoothstep(0., 2.3, uT)) * 2.6);
  vec3 p = mix(far, home, t); p.y += sin(uT * 1.3 + position.x * .25) * .07; float b = uBoom * uBoom; p += normalize(vec3(p.xy - vec2(0., 0.), 3. + seed * 14.)) * b * (18. + seed * 34.);
  vL = lum * t * (1. - uBoom * .75); vS = side; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1., uPx * (1. + b * 1.5) / max(1., -mv.z)); }`;
const HAND_F = `varying float vL, vS; void main(){ vec2 q = abs(gl_PointCoord - .5); if (q.x > .19 || q.y > .47) discard; vec3 gold = mix(vec3(.24, .1, .02), vec3(1.5, .95, .38), vL), bone = mix(vec3(.13, .11, .1), vec3(1.35, 1.26, 1.08), vL); gl_FragColor = vec4(vS < 0. ? gold : bone, 1.) * (.12 + vL * .95); }`;

const glow = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
const attr = (a, n) => new THREE.BufferAttribute(a, n);

/** The sign between the hands: a spark with uneven rays, cut from one piece. */
function spark() {
  const g = new THREE.Group(), long = [1, .8, .93, .74, 1.02, .82, .9, .78, 1, .84, .9, .76];
  const m = new THREE.MeshStandardMaterial({ color: '#f2653a', emissive: '#e2481c', emissiveIntensity: 0.42, roughness: 0.3, metalness: 0.35 });
  long.forEach((l, i) => {
    const s = new THREE.Shape(), a = 0.075, b = 0.125, L = l * 1.5;
    s.moveTo(-a, 0); s.lineTo(-b, L - 0.08); s.quadraticCurveTo(-b, L, -b + 0.07, L); s.lineTo(b - 0.07, L); s.quadraticCurveTo(b, L, b, L - 0.08); s.lineTo(a, 0); s.closePath();
    const x = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 }), m);
    x.geometry.translate(0, 0.05, -0.1); x.rotation.z = (-i / long.length) * TAU + (i % 3) * 0.05; g.add(x);
  });
  g.material = m;
  return g;
}

export function space(canvas, { onPick, onCore, onHover, labels, steady }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#030304');
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 600);
  scene.add(cam);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), GLOW, 0.55, 0.3); composer.addPass(bloom); composer.addPass(new OutputPass());

  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffffffb0'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const u = { uForm: { value: 0 }, uLine: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uPick: { value: -1 }, uShow: { value: 0 }, uBeat: { value: 0 }, uKnown: { value: 0 } };
  const world = new THREE.Group(); scene.add(world);
  const c3 = new THREE.Color(), v3 = new THREE.Vector3(), t3 = new THREE.Vector3(), w3 = new THREE.Vector3();

  // The real sky, all around and far away.
  const pictures = new THREE.TextureLoader(), photo = (f, fn) => { const t = pictures.load(f, fn); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const heaven = new THREE.Mesh(new THREE.SphereGeometry(300, 60, 40), new THREE.MeshBasicMaterial({ map: photo('/sky.jpg'), side: THREE.BackSide, depthWrite: false, color: '#c9c4bd' })); heaven.rotation.set(0.5, 1.9, 0.35); heaven.renderOrder = -2; scene.add(heaven);

  // One of Hubble's galaxies for each group, in the colour of the group.
  const discs = GROUPS.map((g, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...glow, side: THREE.DoubleSide, uniforms: { map: { value: photo(`/galaxy${(i % 4) + 1}.jpg`) }, tint: { value: new THREE.Color(COLORS[g]) }, light: { value: 0 } },
      vertexShader: 'varying vec2 vU; varying float vN; void main(){ vU = vec2(uv.x, uv.y); vec4 mv = modelViewMatrix * vec4(position, 1.); vN = abs(dot(normalize(normalMatrix * vec3(0., 1., 0.)), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 vU; varying float vN; uniform sampler2D map; uniform vec3 tint; uniform float light; void main(){ vec3 c = texture2D(map, vU).rgb; float l = dot(c, vec3(.3, .5, .2)); vec3 k = mix(c, l * tint * 1.7, .62) + pow(l, 3.) * .5; gl_FragColor = vec4(k * light * smoothstep(.02, .3, vN), 1.); }' }));
    m.quaternion.copy(tilt[i]); m.position.copy(centre[i]); m.renderOrder = 1.5; m.frustumCulled = false; world.add(m); return m;
  });

  // The black hole. A ball that only blocks what is behind it, and the picture of the bent light on a plane that faces the owner.
  const holeU = { uTime: u.uTime, uOn: { value: 0 }, uGlow: { value: 0 }, uSpin: { value: 0 }, uSteps: { value: 120 }, uHot: { value: new THREE.Color('#ffb066') }, uCold: { value: new THREE.Color('#d8421a') } };
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(35, 35), new THREE.ShaderMaterial({ vertexShader: HOLE_V, fragmentShader: HOLE_F, uniforms: holeU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  hole.renderOrder = 1; scene.add(hole);
  const block = new THREE.Mesh(new THREE.SphereGeometry(2.7, 32, 24), new THREE.MeshBasicMaterial({ colorWrite: false })); scene.add(block);

  const mat = (hard) => new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { ...u, uHard: { value: hard }, uDust: { value: 1 - hard } }, ...glow });
  function cloud(n, place, material) {
    const pos = new Float32Array(n * 3), body = new Float32Array(n * 3), line = new Float32Array(n * 3), tint = new Float32Array(n * 3), size = new Float32Array(n), seed = new Float32Array(n), group = new Float32Array(n);
    for (let i = 0; i < n; i++) { const o = place(i); o.at.toArray(pos, i * 3); o.body.toArray(body, i * 3); o.line.toArray(line, i * 3); c3.set(o.color).multiplyScalar(o.light).toArray(tint, i * 3); size[i] = o.size; seed[i] = o.seed; group[i] = o.group; }
    const g = new THREE.BufferGeometry();
    for (const [k, a, s] of [['position', pos, 3], ['body', body, 3], ['line', line, 3], ['tint', tint, 3], ['size', size, 1], ['seed', seed, 1], ['group', group, 1]]) g.setAttribute(k, attr(a, s));
    const p = new THREE.Points(g, material); p.frustumCulled = false; p.renderOrder = 2; world.add(p); return p;
  }
  const dustMat = mat(0), starMat = mat(1);
  const WIDE = 45;
  const at = { yaw: 0.7, pitch: 0.3, dist: 58, wantDist: 58, look: new THREE.Vector3(), wantLook: new THREE.Vector3(), form: 0, wantForm: 0, line: 0, wantLine: 0, show: 0, group: -1, level: 0, wantLevel: 0, busy: 0, wantBusy: 0, sway: 0, known: 0 };
  let days = [], count = [], dust, stars, links, map = { stars: [], links: [] };

  // Rings and comets.
  const rings = new THREE.Group(); world.add(rings);
  const lineMat = (o) => new THREE.LineBasicMaterial({ color: '#ffd9b0', transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [r, o] of [[14.4, .1], [15, .05], [41, .06], [48, .04]]) { const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 257 }, (_, i) => new THREE.Vector3(Math.cos(i / 256 * TAU) * r, 0, Math.sin(i / 256 * TAU) * r))); const l = new THREE.Line(g, lineMat(o)); l.userData.o = o; rings.add(l); }
  const comets = Array.from({ length: 9 }, (_, i) => {
    const n = 90, r = 17 + ((i * 5.3) % 21), arc = 0.7 + (i % 3) * 0.35, p = new Float32Array(n * 3), k = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) { const a = -(j / (n - 1)) * arc; p.set([Math.cos(a) * r, 0, Math.sin(a) * r], j * 3); const b = (1 - j / n) ** 2.2 * 0.5; k.set([b, b * 0.88, b * 0.74], j * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(p, 3)); g.setAttribute('color', attr(k, 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const head = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', attr(new Float32Array([r, 0, 0]), 3)), new THREE.PointsMaterial({ map: dot, size: 0.8, color: '#fff2dd', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const o = new THREE.Group(); o.add(l, head); o.rotation.set(Math.sin(i * 2.2) * 0.8, 0, Math.cos(i * 1.4) * 0.8); const spin = new THREE.Group(); spin.add(o); o.userData = { v: (0.1 + (i % 4) * 0.035) * (i % 2 ? 1 : -1) }; if (i % 2 === 0) o.scale.z = -1;
    rings.add(spin); return { o, l, head, inner: new THREE.Group() };
  });

  function setMap(next) {
    map = next; at.known = known(next.stars).all;
    for (const o of [dust, stars, links]) if (o) { world.remove(o); o.geometry.dispose(); }
    count = GROUPS.map((g) => map.stars.filter((s) => s.group === g).length); const share = count.map((c) => Math.sqrt(c + 2)), all = share.reduce((a, b) => a + b, 0);
    const r = dice(11), wide = share.map((s) => 6.4 + s * 0.55);
    const bag = []; share.forEach((s, g) => { for (let i = 0; i < Math.round((s / all) * DUST); i++) bag.push(g); });
    const regions = GROUPS.map((_, i) => ({ u: Math.sin(i * 2.4) * 0.72, a: i * 1.257 + 0.3 }));
    discs.forEach((m, g) => m.scale.setScalar(wide[g]));
    const a = new THREE.Vector3(), b = new THREE.Vector3(), l = new THREE.Vector3();
    // The timeline: every day that has a memory is a step to the right, every galaxy a lane.
    days = [...new Set(map.stars.map((s) => s.date).filter(Boolean))].sort();
    const spot = (g, d, far) => l.set((days.length > 1 ? d / (days.length - 1) - 0.5 : 0) * WIDE + bell(r) * far, 9.4 - g * 2.05 + bell(r) * 0.42, bell(r) * 1.4);
    dust = cloud(bag.length, (i) => {
      const g = bag[i], inner = r() < 0.06;
      if (inner) { const d = 8.5 + r() * 7, t = r() * TAU; a.set(Math.cos(t) * d, bell(r) * 0.5, Math.sin(t) * d); } else inGalaxy(g, r, wide[g], a);
      inBody(r, b);
      spot(g, r() * Math.max(1, days.length - 1), 0.6);
      return { at: a, body: b, line: l, color: inner ? '#ffcf9e' : COLORS[GROUPS[g]], light: 0.12 + r() ** 4 * 0.75, size: 0.06 + r() ** 6 * 0.34, seed: r(), group: inner ? -5 : g };
    }, dustMat);
    const m = map.stars.length;
    stars = cloud(m, (i) => {
      const s = map.stars[i], g = Math.max(0, GROUPS.indexOf(s.group)), q = dice(hash(s.title));
      inGalaxy(g, q, wide[g] * 0.94, a);
      if (s.group === 'chats') nerve(Math.floor(q() * NERVES), q() < 0.5 ? -1 : 1, 0.12 + q() * 0.85, b, 1); else brainSkin(q, regions[g], 0.3, b);
      spot(g, Math.max(0, days.indexOf(s.date)), 0.55);
      return { at: a, body: b, line: l, color: COLORS[GROUPS[g]], light: 1, size: 0.7 + s.size * 0.7, seed: q(), group: g };
    }, starMat);
    // A thread between memories that name each other, and a faint one to the next in the same galaxy.
    const pairs = [...map.links.map((l) => [...l, 0.05])];
    GROUPS.forEach((g) => { const mine = map.stars.map((s, i) => [s, i]).filter(([s]) => s.group === g).map(([, i]) => i); mine.slice(1).forEach((x, j) => pairs.push([mine[Math.floor(j / 2)], x, 0.1])); });
    const P = stars.geometry.attributes.position, B = stars.geometry.attributes.body, L = stars.geometry.attributes.line, T = stars.geometry.attributes.tint, G = stars.geometry.attributes.group, S = stars.geometry.attributes.seed;
    const n = pairs.length * 2, put = { position: new Float32Array(n * 3), body: new Float32Array(n * 3), line: new Float32Array(n * 3), tint: new Float32Array(n * 3), group: new Float32Array(n), seed: new Float32Array(n), size: new Float32Array(n) };
    pairs.forEach(([x, y, o], i) => [x, y].forEach((s, e) => { const k = i * 2 + e; for (let j = 0; j < 3; j++) { put.position[k * 3 + j] = P.array[s * 3 + j]; put.body[k * 3 + j] = B.array[s * 3 + j]; put.line[k * 3 + j] = L.array[s * 3 + j]; put.tint[k * 3 + j] = T.array[s * 3 + j] * o; } put.group[k] = G.array[s]; put.seed[k] = S.array[s]; }));
    const lg = new THREE.BufferGeometry(); for (const k in put) lg.setAttribute(k, attr(put[k], ['position', 'body', 'line', 'tint'].includes(k) ? 3 : 1));
    links = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ vertexShader: STAR_V, uniforms: { ...u, uDust: { value: 0 } }, fragmentShader: 'varying vec3 vC; varying float vA; uniform float uForm, uLine, uPick; void main(){ gl_FragColor = vec4(vC, 1.) * vA * (1. - max(uForm, uLine) * .72) * (uPick > -.5 ? 2.4 : 1.); }', ...glow }));
    links.frustumCulled = false; links.renderOrder = 2; world.add(links);
  }
  setMap(map);

  // ---- The opening: two hands, the spark, and in we go ----------------------------------------------------------
  let intro = null;
  async function open(skip, onBoom) {
    if (skip) { intro = null; at.show = 1; holeU.uOn.value = 1; at.dist = at.wantDist; return; }
    const raw = new Uint16Array(await (await fetch('/hands.bin')).arrayBuffer()), n = raw.length / 3, r = dice(3);
    const p = new Float32Array(n * 3), far = new Float32Array(n * 3), lum = new Float32Array(n), seed = new Float32Array(n), side = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const right = raw[i * 3] >= 4000, x = raw[i * 3] - (right ? 4000 : 0), s = right ? 1 : -1;
      p.set([(x - 671) / 54, (236 - raw[i * 3 + 1]) / 54, 0], i * 3); far.set([p[i * 3] * 1.3 + s * (6 + r() * 16), p[i * 3 + 1] + bell(r) * 11, -r() * 26 + 6], i * 3);
      lum[i] = Math.pow(raw[i * 3 + 2] / 255, 1.25); seed[i] = r(); side[i] = s;
    }
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['far', far, 3], ['lum', lum, 1], ['seed', seed, 1], ['side', side, 1]]) g.setAttribute(k, attr(a, s));
    const uu = { uT: { value: 0 }, uBoom: { value: 0 }, uGap: { value: 2.05 }, uPx: { value: 1 } };
    const hands = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: HAND_V, fragmentShader: HAND_F, uniforms: uu, ...glow, depthTest: false })); hands.frustumCulled = false; hands.renderOrder = 5;
    const sign = spark(); sign.scale.setScalar(0.001);
    const front = new THREE.Group(); front.position.z = -21; front.add(hands, sign);
    const key = new THREE.PointLight('#ffe9cf', 160, 0, 2), back = new THREE.PointLight('#ff7a3c', 90, 0, 2); key.position.set(3, 4, 7); back.position.set(-5, -3, 3); front.add(key, back);
    cam.add(front);
    intro = { t: 0, uu, sign, front, boom: false, onBoom };
    return new Promise((done) => { intro.done = done; });
  }
  function playIntro(dt) {
    const i = intro; i.t += dt; const t = i.t, wide = 2 * Math.tan((cam.fov * Math.PI) / 360) * 21 * cam.aspect;
    i.front.scale.setScalar(wide / 30); // the arms always run off both sides
    i.uu.uT.value = t; i.uu.uPx.value = u.uPx.value * 0.047 * (wide / 30); i.uu.uGap.value = 2.05 - ease((t - 2.9) / 0.6) * 0.75;
    const boom = ease((t - 3.45) / 0.95); i.uu.uBoom.value = boom;
    i.sign.scale.setScalar(Math.max(0.001, ease((t - 1.05) / 0.7) * (1 + ease((t - 2.9) / 0.55) * 0.35) * (1 - ease((t - 3.4) / 0.2))));
    i.sign.rotation.y = t * 2.1; i.sign.rotation.z = Math.sin(t * 0.7) * 0.12; i.sign.material.emissiveIntensity = 0.42 + ease((t - 2.9) / 0.5) * 1.5;
    bloom.strength = GLOW + ease((t - 2.9) / 0.5) * 0.4 - ease((t - 3.5) / 0.9) * 0.4;
    if (t > 3.45) { if (!i.boom) { i.boom = true; i.onBoom?.(); at.dist = 7; } const k = ease((t - 3.45) / 1.7); at.show = k; holeU.uOn.value = ease((t - 3.45) / 0.8); at.dist += (at.wantDist - at.dist) * Math.min(1, dt * (0.6 + k * 2.2)); }
    if (t > 5.3) endIntro();
  }
  function endIntro() { if (!intro) return; const d = intro.done; if (!intro.boom) intro.onBoom?.(); cam.remove(intro.front); intro = null; at.show = 1; holeU.uOn.value = flatView() > 0.5 ? 0 : 1; bloom.strength = GLOW; d(); }

  // ---- Moving about --------------------------------------------------------------------------------------------------
  const flatView = () => Math.max(at.form, at.line);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag = null, hover = -1, mouse = null, lit = new Map();
  const where = (i, out) => { const P = stars.geometry.attributes; return out.fromArray(P.position.array, i * 3).lerp(t3.fromArray(P.body.array, i * 3), at.form).lerp(t3.fromArray(P.line.array, i * 3), at.line).applyMatrix4(world.matrixWorld); };
  const flat = (v) => { v.project(cam); return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (0.5 - v.y * 0.5) * canvas.clientHeight }; };
  function nearest(x, y) {
    let best = -1, d = 20;
    for (let i = 0; i < map.stars.length; i++) { if (at.group >= 0 && GROUPS[at.group] !== map.stars[i].group) continue; const p = flat(where(i, v3)); if (!p) continue; const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; best = i; } }
    return best;
  }
  const inCore = (x, y) => { if (flatView() > 0.5) return false; const p = flat(v3.set(0, 0, 0)); return p && Math.hypot(p.x - x, p.y - y) < (canvas.clientHeight * 4.1) / cam.position.length(); };
  // The same three for the mouse and for a hand in front of the camera.
  const press = (x, y) => { drag = { x, y, moved: 0 }; };
  const zoom = (k) => { at.wantDist = THREE.MathUtils.clamp(at.wantDist * k, 6, 110); };
  function glide(x, y) {
    mouse = { x, y };
    if (!drag) return;
    const dx = x - drag.x, dy = y - drag.y; drag.x = x; drag.y = y; drag.moved += Math.abs(dx) + Math.abs(dy);
    at.yaw -= dx * 0.005; at.pitch = THREE.MathUtils.clamp(at.pitch + dy * 0.004, -1.3, 1.3);
  }
  function lift(x, y, slack = 6) { const click = drag && drag.moved < slack; drag = null; if (!click) return; if (intro) return endIntro(); const i = nearest(x, y); if (i >= 0) onPick(map.stars[i]); else if (inCore(x, y)) onCore(); }
  canvas.addEventListener('pointerdown', (e) => { press(e.offsetX, e.offsetY); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => glide(e.offsetX, e.offsetY));
  canvas.addEventListener('pointerup', (e) => lift(e.offsetX, e.offsetY));
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0011)); }, { passive: false });

  let quality = 1, wh = [0, 0], slow = 0, n = 0; // quality: the share of pixels, less on a laptop that has a hard time with it
  const SHARP = 1.25, MAX_MS = 12; // a glowing picture needs no more pixels than this, and the drawing may take a third of the graphics chip, not all of it: the rest of the laptop needs it
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight, px = Math.min(devicePixelRatio, steady ? 2 : SHARP) * quality;
    if (wh[0] === w && wh[1] === h && wh[2] === px) return; wh = [w, h, px];
    renderer.setPixelRatio(px); renderer.setSize(w, h, false); composer.setPixelRatio(px); composer.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix(); u.uPx.value = (h * px) / (2 * Math.tan((cam.fov * Math.PI) / 360)); holeU.uSteps.value = quality >= 1 ? 120 : 75;
  }
  let last = performance.now(), hidden = false, cost = 0, drawn = 0; const gl = renderer.getContext(), one = new Uint8Array(4);
  function frame(now) {
    // Thirty pictures a second while he talks or works, more while the owner turns it, twenty when nothing happens. None at all while they work in another app.
    if (hidden && !intro && drawn > 2) { setTimeout(() => { if (hidden) renderer.setAnimationLoop(null); }); return; } // three asks for the next frame after this one, so not from in here
    if (now - last < (intro || drag ? 14 : at.level > 0.02 || at.busy > 0.05 ? 31 : 47)) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fit(); u.uTime.value += calm ? dt * 0.2 : dt;
    const k = 1 - Math.exp(-dt * 3.2);
    if (intro) playIntro(dt); else at.dist += (at.wantDist - at.dist) * k;
    at.form += (at.wantForm - at.form) * (1 - Math.exp(-dt * 1.9)); at.line += (at.wantLine - at.line) * (1 - Math.exp(-dt * 1.9)); at.look.lerp(at.wantLook, k); at.level += (at.wantLevel - at.level) * (1 - Math.exp(-dt * 14)); at.busy += (at.wantBusy - at.busy) * k;
    if (!drag && !calm) at.yaw += dt * (at.wantLine ? Math.cos((at.sway += dt) * 0.2) * 0.03 : at.wantForm ? Math.cos((at.sway += dt) * 0.25) * 0.1 : 0.035) * (at.group >= 0 ? 0.35 : 1);
    u.uKnown.value = at.wantForm ? u.uKnown.value + (at.known - u.uKnown.value) * (1 - Math.exp(-dt * 0.9)) : at.form < 0.05 ? 0 : u.uKnown.value; u.uForm.value = at.form; u.uLine.value = at.line; u.uShow.value = at.show; u.uPick.value = at.group; u.uBeat.value = at.level;
    const on = Math.max(0, 1 - flatView() * 2.2);
    if (!intro) holeU.uOn.value = on * at.show;
    holeU.uGlow.value = at.level * 0.9 + at.busy * 0.2; holeU.uSpin.value += dt * (0.5 + at.busy * 1.6 + at.level * 0.8);
    block.visible = hole.visible = holeU.uOn.value > 0.01; rings.visible = on > 0.01 && at.show > 0.3;
    discs.forEach((m, g) => { m.visible = on > 0.01; m.material.uniforms.light.value = on * at.show * (at.group < 0 || at.group === g ? 0.95 : 0.12) * (count[g] ? 1 : 0.35); });
    heaven.material.color.setScalar(0.25 + 0.55 * at.show); heaven.position.copy(cam.position);
    rings.children.forEach((c) => { if (c.isLine) c.material.opacity = c.userData.o * on * at.show; });
    comets.forEach(({ o, l, head }, i) => { l.rotation.y -= dt * Math.abs(o.userData.v) * (1 + at.busy * 2); head.rotation.y = l.rotation.y; l.material.opacity = head.material.opacity = on * at.show * (i % 2 ? 0.55 : 0.8); });
    cam.position.set(Math.sin(at.yaw) * Math.cos(at.pitch), Math.sin(at.pitch), Math.cos(at.yaw) * Math.cos(at.pitch)).multiplyScalar(at.dist).add(at.look); cam.lookAt(at.look); cam.updateMatrixWorld();
    hole.quaternion.copy(cam.quaternion);
    // Now and then it waits for the graphics chip to finish, to see what a picture really costs. Twice in a row too much: fewer pixels.
    const look = !steady && !intro && ++n > 5 && (n < 24 || n % 20 === 0);
    if (look) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    const clean = look && performance.now();
    composer.render(dt); drawn += 1;
    if (look) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); cost = performance.now() - clean; slow = cost > MAX_MS ? slow + 1 : 0; if (slow > 1 && quality > 0.55) { quality = Math.max(0.55, quality * 0.8); slow = 0; } }
    if (!intro) names(now);
  }
  renderer.setAnimationLoop(frame);

  // Names of the galaxies, of the star under the mouse, of what an answer came from, and of all in a galaxy that is open.
  const pool = [];
  function names() {
    if (mouse && !drag) { const i = nearest(mouse.x, mouse.y); if (i !== hover) { hover = i; onHover(i >= 0 ? map.stars[i] : null); } canvas.style.cursor = i >= 0 || inCore(mouse.x, mouse.y) ? 'pointer' : 'grab'; }
    const list = [];
    if (at.group < 0) GROUPS.forEach((g, i) => { const n = map.stars.filter((s) => s.group === g).length; if (!n) return; if (at.form > 0.5) return; const p = flat((at.line > 0.5 ? v3.set(-WIDE / 2 - 3.4, 9.4 - i * 2.05, 0) : v3.copy(centre[i]).setY(centre[i].y + 4)).applyMatrix4(world.matrixWorld)); if (p) list.push({ ...p, text: g, sub: n, kind: 'group' }); });
    if (at.line > 0.5) { const step = Math.ceil(days.length / 9); days.forEach((d, i) => { if (i % step) return; const p = flat(v3.set((i / Math.max(1, days.length - 1) - 0.5) * WIDE, 9.4 - GROUPS.length * 2.05 + 0.6, 0)); if (p) list.push({ ...p, text: new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), kind: 'day' }); }); }
    const seen = new Set();
    const add = (i, kind) => { if (seen.has(i)) return; seen.add(i); const p = flat(where(i, v3)); if (p) list.push({ ...p, text: map.stars[i].title, kind }); };
    const t = performance.now(); for (const [i, until] of lit) if (t > until) lit.delete(i); else add(i, 'lit');
    if (hover >= 0 && hover < map.stars.length) add(hover, 'hover');
    if (at.group >= 0) { let n = 0; map.stars.forEach((s, i) => { if (n < 46 && s.group === GROUPS[at.group]) { add(i, 'note'); n += 1; } }); }
    // No name over the conversation, and none on top of another.
    const talk = document.getElementById('log'), box = talk?.childElementCount ? talk.getBoundingClientRect() : null, base = canvas.getBoundingClientRect();
    for (let i = list.length - 1; i >= 0; i--) { const l = list[i]; if (l.kind !== 'group') continue; if (box && l.x + base.left > box.left - 50 && l.x + base.left < box.right + 50 && l.y + base.top > box.top - 30) list.splice(i, 1); else while (list.some((o, j) => j > i && o.kind === 'group' && Math.abs(o.x - l.x) < 84 && Math.abs(o.y - l.y) < 44)) l.y -= 46; }
    while (pool.length < list.length) { const e = document.createElement('div'); e.append(document.createElement('b'), document.createElement('i')); labels.append(e); pool.push(e); }
    pool.forEach((e, i) => { const l = list[i]; if (!l) { e.style.display = 'none'; return; } e.style.display = ''; e.className = l.kind; if (e.firstChild.textContent !== l.text) e.firstChild.textContent = l.text; e.lastChild.textContent = l.sub ?? ''; e.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px)`; });
  }

  return {
    press, glide, lift, zoom, setMap, open, skip: endIntro, groups: GROUPS,
    view(name) { at.wantForm = name === 'brain' ? 1 : 0; at.wantLine = name === 'time' ? 1 : 0; at.group = -1; at.wantLook.set(0, name === 'brain' ? -2.6 : 0, 0); at.wantDist = name === 'brain' ? 43 : name === 'time' ? 48 : 58; if (name === 'brain') at.yaw = 0.62; if (name === 'time') at.yaw = -0.12; at.sway = 0; at.pitch = name === 'universe' ? 0.3 : 0.08; },
    group(g) { at.group = GROUPS.indexOf(g); if (at.group < 0) return this.view(at.wantForm ? 'brain' : at.wantLine ? 'time' : 'universe'); if (!at.wantForm && !at.wantLine) { at.wantLook.copy(centre[at.group]); at.wantDist = 19; } },
    focus(title) { const i = map.stars.findIndex((s) => s.title.toLowerCase() === title.toLowerCase()); if (i < 0) return; lit.set(i, performance.now() + 9000); at.wantLook.copy(where(i, w3)); at.wantDist = at.wantForm ? 15 : 12; },
    light(titles) { for (const t of titles) { const i = map.stars.findIndex((s) => s.title.toLowerCase() === t.toLowerCase()); if (i >= 0) lit.set(i, performance.now() + 9000); } },
    level(v) { at.wantLevel = Math.min(1, v); }, busy(v) { at.wantBusy = v ? 1 : 0; }, hide(v) { hidden = v; if (!v) { last = performance.now(); renderer.setAnimationLoop(frame); } }, cost: () => ({ ms: Math.round(cost), quality, frames: drawn }),
  };
}
