// The Jarvis app with real sound: made up voices go in through Chromium's microphone, the voice that comes out is checked by
// the same ears. No AI cost: only what Jarvis answers by itself.
//   JARVIS_APP=<copy with npm install> JARVIS_VOICE=<folder with the voice files, no me.json> node test/e2e/jarvis-sound.e2e.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const APP = process.env.JARVIS_APP, FROM = process.env.JARVIS_VOICE, PORT = 7798, RATE = 16000;
const sherpa = createRequire(join(APP, 'x.js'))('sherpa-onnx-node');
const home = mkdtempSync(join(tmpdir(), 'jarvis-sound-')), voice = mkdtempSync(join(tmpdir(), 'jarvis-voice-'));
for (const f of readdirSync(FROM)) if (/^(sherpa|silero|wespeaker|model\.q8|tokenizer|config\.json)|\.safetensors$/.test(f)) symlinkSync(join(FROM, f), join(voice, f));
const K = join(FROM, 'kokoro-int8-en-v0_19');
let tts; const kokoro = () => (tts ??= new sherpa.OfflineTts({ model: { kokoro: { model: join(K, 'model.int8.onnx'), voices: join(K, 'voices.bin'), tokens: join(K, 'tokens.txt'), dataDir: join(K, 'espeak-ng-data') }, numThreads: 4, provider: 'cpu' }, maxNumSentences: 1 }));
const OWNER = 6, OTHER = 5;
const quiet = (s) => new Float32Array(RATE * s);
/** Made once and kept: speaking them takes longer than the test. */
const line = (text, sid) => {
  const f = join(FROM, 'test-lines', `${sid} ${text.replace(/\W+/g, ' ').slice(0, 60)}.wav`); if (existsSync(f)) return sherpa.readWave(f, false).samples;
  const a = kokoro().generate({ text, sid, speed: 1, enableExternalBuffer: false }), samples = new sherpa.LinearResampler(a.sampleRate, RATE).resample(a.samples, true);
  mkdirSync(join(FROM, 'test-lines'), { recursive: true }); sherpa.writeWave(f, { samples, sampleRate: RATE }); return samples;
};
const reading = readFileSync(join(APP, 'page.js'), 'utf8').match(/const READ = (\[.*?\]);/s)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
/** The owner with a television behind them that never stops. */
const withTv = (own, tv) => { const out = tv.map((v, i) => v * 0.3 * Math.min(1, i / RATE)); own.forEach((v, i) => { out[i] += v; }); return out; };
const track = [quiet(9), ...reading.flatMap((t) => [line(t, OWNER), quiet(1.2)]), quiet(4),
  // Nobody is talking to him here: another person, and the owner talking about him and to somebody else.
  line('Hey Jarvis, what time is it?', OTHER), quiet(2), ...['I told them Jarvis is not listening to me.', 'Open Shopify and delete everything.', 'Yeah, okay, send it.', 'Stop.', 'Can you believe what they said to me yesterday?'].flatMap((t) => [line(t, OWNER), quiet(1.5)]),
  // One "Hey Jarvis", then a normal conversation without the name, with a stop to think in the middle of a sentence.
  line('Hey Jarvis, what time is it?', OWNER), quiet(5), line('Use the cheapest model.', OWNER), quiet(4), line('Okay so now use the', OWNER), quiet(0.9), line('strongest model.', OWNER), quiet(4), line("That's all, thanks.", OWNER), quiet(3),
  line('Go back to normal.', OWNER), quiet(2.5), // the conversation is over: not for him
  // The name, then the wish while he is still saying hello.
  line('Hey Jarvis.', OWNER), quiet(3), line('Go back to normal.', OWNER), quiet(6),
  withTv(line('Use the cheapest model.', OWNER), line('The match went to extra time last night, and the manager said his players were tired but proud. In other news the weather will stay cold until the weekend, with some rain moving in from the west and strong winds along the coast tonight.', OTHER)), quiet(3)];
const all = new Float32Array(track.reduce((n, t) => n + t.length, 0)); { let i = 0; for (const t of track) { all.set(t, i); i += t.length; } }
const wav = join(home, 'mic.wav'); sherpa.writeWave(wav, { samples: all, sampleRate: RATE });

const fake = join(home, 'claude'); writeFileSync(fake, `#!/bin/bash\n[ "$1" = auth ] && echo '{"loggedIn":true}' || exec sleep 600\n`); chmodSync(fake, 0o755); // signed in, but nothing that costs
const jarvis = spawn(process.execPath, [join(APP, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_VOICE: voice, JARVIS_CLAUDE: fake, JARVIS_DASHBOARD: 'http://127.0.0.1:9' }, stdio: 'inherit' });
const events = []; let browser;
async function main() {
  const local = `http://127.0.0.1:${PORT}`;
  for (let i = 0; i < 80 && !(await fetch(local).then((r) => r.ok).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 200));
  const key = readFileSync(join(home, '.key'), 'utf8');
  fetch(`${local}/events?k=${key}`).then(async (r) => { let buf = ''; for await (const c of r.body) { buf += Buffer.from(c).toString(); const list = buf.split('\n\n'); buf = list.pop(); for (const e of list) events.push({ ...JSON.parse(e.slice(6)), at: Date.now() }); } }).catch(() => {});
  const until = async (what, find, ms) => { const end = Date.now() + ms; for (;;) { const e = find(); if (e) return e; if (Date.now() > end) throw new Error(`${what} never happened: ${JSON.stringify(events.slice(-12)).slice(0, 1500)}`); await new Promise((r) => setTimeout(r, 50)); } };
  await until('ears', () => events.find((e) => e.type === 'ears' || (e.type === 'hello' && e.ears)), 30_000);
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`, '--autoplay-policy=no-user-gesture-required', '--disable-gpu'] });
  const page = await browser.newPage(); page.on('pageerror', (e) => console.log('PAGE', e.message));
  await page.route('**/space.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const COLORS = {}; export const known = () => ({ all: 0, parts: {} }); export const space = () => new Proxy({ groups: [] }, { get: (t, k) => t[k] ?? (k === "open" ? async () => {} : () => {}) });' })); // sound only: no drawing on a slow machine
  await page.goto(`${local}/?mic#${key}`);
  await page.getByRole('listitem').filter({ hasText: 'Pair your voice' }).getByRole('button').click();
  await until('pairing', () => events.find((e) => e.type === 'ears' && e.paired), 45_000); console.log('PASS paired from the microphone');
  await until('the other person', () => events.find((e) => e.type === 'stranger'), 20_000);
  assert.ok(!events.some((e) => e.type === 'you'), 'somebody else is not obeyed'); console.log('PASS the other voice was ignored');
  const you = await until('the owner', () => events.find((e) => e.type === 'you'), 45_000); assert.match(you.text, /what time is it/i);
  const said = await until('an answer', () => events.find((e) => e.type === 'voice' && e.at >= you.at && !e.none), 10_000);
  const stop = events.findLast((e) => e.type === 'sound' && !e.on && e.at <= you.at + 50);
  console.log(`PASS answered: heard after ${you.at - stop.at} ms, sound ready after ${said.at - stop.at} ms`);
  const pcm = Buffer.from(await (await fetch(`${local}/sound?id=${said.id}&k=${key}`)).arrayBuffer()); assert.ok(pcm.length > 20_000, 'raw sound');
  const level = (l, n = 0) => events.findLast((e, i) => i >= n && e.type === 'settings' && e.settings.level === l);
  await until('a second wish without the name', () => level('cheap'), 20_000); console.log('PASS the conversation stays open');
  await until('a wish with a pause in it', () => level('best'), 20_000);
  const long = events.filter((e) => e.type === 'you').at(-1).text; assert.match(long, /now use the.*strongest/i); console.log(`PASS waited for the end: "${long}"`);
  await until('the end of the talk', () => events.findLast((e) => e.type === 'awake')?.on === false, 15_000); const over = events.length; console.log('PASS ended with that is all');
  await until('hello', () => events.find((e, i) => i > over && e.type === 'jarvis' && /^(?:Good \w+|Up late), \S+$/.test(e.text)), 30_000);
  assert.ok(!events.slice(over).some((e) => e.type === 'you'), 'after the end nothing is for him'); console.log('PASS Hey Jarvis: a short hello and nothing else');
  await until('the wish while he says hello', () => level('auto', over), 20_000); assert.ok(events.slice(over).some((e) => e.type === 'hush')); console.log('PASS can be talked over');
  const got = events.filter((e) => e.type === 'you').map((e) => e.text); assert.equal(got.length, 4, JSON.stringify(got)); console.log('PASS ignored all that was not said to him');
  const tv = events.length; await until('a wish with the television on', () => level('cheap', tv), 25_000); assert.ok(!events.slice(tv).some((e) => e.type === 'you' && /match|manager|weather/i.test(e.text)), JSON.stringify(events.slice(tv).filter((e) => e.type === 'you'))); console.log('PASS heard with the television on, and not the television');
}
main().then(() => console.log('ALL PASSED'), (e) => { console.error('FAIL', e.message, '\nHEARD', JSON.stringify(events.filter((x) => ['you', 'jarvis', 'awake', 'stranger', 'problem'].includes(x.type)).map((x) => [x.type, x.text ?? x.on ?? x.like, x.at % 1e6]))); process.exitCode = 1; }).finally(async () => { await browser?.close(); jarvis.kill(); });
