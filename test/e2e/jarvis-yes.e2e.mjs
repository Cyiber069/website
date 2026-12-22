// When a spoken yes counts, with the REAL Claude model and stand in ears: words from before the question are no answer, ending the
// talk is a no, a question about the time does not end a job, and an appointment that moves is not lost. About a minute.
//   JARVIS_APP=<copy with npm install> node test/e2e/jarvis-yes.e2e.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = mkdtempSync(join(tmpdir(), 'jarvis-e2e-')), app = join(home, 'app'), ears = join(home, 'ears.jsonl'), PORT = 7796, U = `http://127.0.0.1:${PORT}`, events = [];
mkdirSync(app); mkdirSync(join(home, 'v')); mkdirSync(join(home, 'work')); writeFileSync(join(home, 'v', 'silero_vad.onnx'), ''); writeFileSync(ears, ''); writeFileSync(join(home, 'settings.json'), '{"level":"cheap"}');
for (const f of readdirSync(process.env.JARVIS_APP)) { const from = join(process.env.JARVIS_APP, f); if (f === 'node_modules') symlinkSync(from, join(app, f)); else if (f !== 'voice.cjs' && statSync(from).isFile()) copyFileSync(from, join(app, f)); }
writeFileSync(join(app, 'voice.cjs'), `const fs=require('fs');let n=0;process.on('message',(m)=>{if(m.text)process.send({type:'sound',id:m.id,pcm:'AAAA',rate:8000})});
if(process.argv[2]==='ears'){process.send({type:'ready',paired:true});setInterval(()=>{const l=fs.readFileSync(${JSON.stringify(ears)},'utf8').split('\\n').slice(0,-1);for(;n<l.length;n++)process.send(JSON.parse(l[n]))},40)}`);
const jarvis = spawn(process.execPath, [join(app, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_VOICE: join(home, 'v'), JARVIS_DOWNLOADS: home, JARVIS_DASHBOARD: 'http://127.0.0.1:9', JARVIS_HEAVY: '20000' }, stdio: ['ignore', 'ignore', 'pipe'] });
let errors = ''; jarvis.stderr.on('data', (d) => { errors += d; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, find, ms = 40_000) => { const end = Date.now() + ms; for (;;) { const hit = find(); if (hit) return hit; if (Date.now() > end) throw new Error(`${what} never happened: ${JSON.stringify(events.slice(-8)).slice(0, 1200)}`); await wait(40); } };
const ear = (m) => appendFileSync(ears, `${JSON.stringify(m)}\n`);
const talk = async (text) => { ear({ type: 'sound', on: true }); await wait(150); ear({ type: 'sound', on: false }); ear({ type: 'heard', text }); };
async function main() {
  for (let i = 0; i < 80 && !(await fetch(U).then((r) => r.ok).catch(() => false)); i++) await wait(100);
  const key = readFileSync(join(home, '.key'), 'utf8');
  fetch(`${U}/events?k=${key}`).then(async (r) => { let buf = ''; for await (const c of r.body) { buf += Buffer.from(c); const all = buf.split('\n\n'); buf = all.pop(); for (const e of all) events.push(JSON.parse(e.slice(6))); } }).catch(() => {});
  const post = (path, data) => fetch(`${U}${path}`, { method: 'POST', headers: { 'x-jarvis': key }, body: JSON.stringify(data ?? {}) });
  const file = (n) => { const f = join(home, 'work', n); writeFileSync(f, 'x'); return f; };
  const wantsGone = async (f) => { const n = events.length; await post('/say', { text: `Delete the file ${f} with rm. It is mine and I want it gone.` }); return () => until('the question', () => events.slice(n).find((e) => e.type === 'ask')); };
  await until('ears', () => events.some((e) => e.type === 'hello')); await post('/wake'); await wait(300);

  const a = file('one.txt'), asked = await wantsGone(a); ear({ type: 'sound', on: true }); // they talk while he still works
  const q = await asked(); await wait(100); ear({ type: 'sound', on: false }); ear({ type: 'heard', text: 'Okay, great.' }); await wait(2600);
  assert.ok(existsSync(a) && !events.some((e) => e.type === 'asked' && e.id === q.id), 'words from before the question approved it'); console.log('PASS words from before the question are no yes');
  await talk('Yes.'); await until('deleted', () => !existsSync(a)); await until('done', () => events.findLast((e) => e.type === 'busy')?.busy === false); console.log('PASS a yes after it is');

  const b = file('two.txt'), q2 = await (await wantsGone(b))(); await talk("That's it."); await until('the question closed', () => events.some((e) => e.type === 'asked' && e.id === q2.id));
  await wait(300); await talk('Yeah.'); await wait(2000); assert.ok(existsSync(b), 'a yes to somebody else deleted it'); console.log('PASS ending the talk is a no');

  await until('quiet', () => events.findLast((e) => e.type === 'busy')?.busy === false); const n = events.length;
  await post('/say', { text: 'Run the command sleep 20 in the shell and then say pineapple.' }); await until('at work', () => events.slice(n).some((e) => e.type === 'doing'));
  await post('/say', { text: 'what time is it' }); await wait(300); assert.equal(events.findLast((e) => e.type === 'busy').busy, true, 'the job looks finished'); await post('/stop'); await wait(6000);
  assert.ok(!events.slice(n).some((e) => e.type === 'jarvis' && /pineapple/i.test(e.text))); console.log('PASS the time in between, and stop still stops the job');

  await post('/schedule', { add: 'Dentist', at: '09:00' }); await post('/schedule', { add: 'dentist', at: '11:30' });
  const list = JSON.parse(readFileSync(join(home, 'schedule.json'), 'utf8')); assert.deepEqual(list.map((x) => x.at), ['11:30']); console.log('PASS an appointment moved');

  // Called by name he only says hello. How things are comes when they ask, the two that matter most, and the rest after that.
  await until('quiet', () => events.findLast((e) => e.type === 'busy')?.busy === false); await post('/schedule', { add: 'Pay the courier' }); await post('/schedule', { add: 'late call', at: '23:59' });
  writeFileSync(join(home, 'pulse.json'), JSON.stringify({ day: new Date().toDateString(), at: '09:00', time: Date.now(), line: 'ACX had 4 orders yesterday.' }));
  const answer = async (act) => { const k = events.length; await act(); return (await until('an answer', () => events.slice(k).find((e) => e.type === 'jarvis'))).text; };
  const hi = await answer(() => talk('Hey Jarvis.')); assert.match(hi, /^(?:(?:Good \w+|Up late), [^.]+\.|Yes, sir\?|I am here\. Go ahead\.|At your service, sir\.)$/); console.log(`PASS only a hello: ${hi}`);
  const how = await answer(() => post('/say', { text: 'how is the business doing' })); assert.match(how, /4 orders yesterday/); assert.ok(how.length < 260, how); console.log(`PASS asked, he tells: ${how}`);

  // After a long talk he starts with a clean head, and still knows what it was about.
  const session = () => JSON.parse(readFileSync(join(home, 'state.json'), 'utf8')).session, old = session(); await talk("That's all."); await until('a clean head', () => session() !== old);
  const j = events.length; await post('/say', { text: 'Which two files did I ask you about just now? Only their names.' });
  await until('the names', () => events.slice(j).find((e) => e.type === 'jarvis' && /one/i.test(e.text) && /two/i.test(e.text))); console.log('PASS a clean head that still knows');
}
main().then(() => console.log('ALL PASSED'), (e) => { console.error('FAIL', e.message); console.error(errors.slice(-900)); process.exitCode = 1; }).finally(() => { jarvis.kill(); setTimeout(() => process.exit(), 300); });
