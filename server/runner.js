// Runs queued tasks: launches the agent, streams what it does into the feed, runs the project's
// quality checks, enforces budgets, and routes the result to review.
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync, exec } = require('child_process');
const WIN = process.platform === 'win32';
const kill = (pid, sync) => { try { WIN ? (sync ? spawnSync : spawn)('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }) : process.kill(pid, 'SIGTERM'); } catch {} };
const S = require('./store');
const V = require('./vault');
const market = require('./market');
const secrets = require('./secrets');

// Forward slashes work in Bash, PowerShell and cmd on Windows, and avoid backslash-escaping surprises in Git Bash.
const CLI = path.join(S.ROOT, 'cli.js').split(path.sep).join('/');
const MAX_ATTEMPTS = 3;
const PER_TASK_CAP = 5;
const running = new Map(); // taskId -> run { child, timers }
const checkChain = new Map(); // projectId -> promise, so one project's checks never overlap
let port = 4600;
// ---- Finding Claude Code ----
// Looks on PATH and in the folders its installers use, so a new install is found even when this window's PATH
// is out of date. A positive result is kept; a negative one is re-checked every 20 seconds, so installing
// Claude Code while the app runs is picked up without a restart.
const os = require('os');
let cli = { found: false, path: '', version: '', checkedAt: 0 };

function candidates() {
  const home = os.homedir(), env = process.env, list = [];
  if (env.NIGHTSHIFT_CLAUDE) return [env.NIGHTSHIFT_CLAUDE]; // explicit override (also used by tests)
  if (WIN) {
    try { list.push(...spawnSync('where.exe', ['claude'], { encoding: 'utf8', timeout: 8000, windowsHide: true }).stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean)); } catch {}
    list.push(path.join(home, '.local', 'bin', 'claude.exe'));
    if (env.APPDATA) list.push(path.join(env.APPDATA, 'npm', 'claude.cmd'));
    if (env.LOCALAPPDATA) list.push(path.join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'claude.exe'));
  } else {
    try { const w = spawnSync('which', ['claude'], { encoding: 'utf8', timeout: 8000 }).stdout.trim(); if (w) list.push(w); } catch {}
    list.push(path.join(home, '.local', 'bin', 'claude'), path.join(home, '.claude', 'local', 'claude'), '/usr/local/bin/claude', '/opt/homebrew/bin/claude');
  }
  return [...new Set(list)].filter(p => { try { return fs.statSync(p).isFile(); } catch { return false; } });
}
const needsShell = (p) => WIN && /\.(cmd|bat)$/i.test(p); // Windows can only start .cmd files through cmd.exe
const quoteWin = (a) => /[\s&|<>^%()!,;="]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a;
// Runs Claude Code with the given arguments, safely on every platform.
// The prompt goes in as an argument with no input stream attached: on Windows, Claude Code can wait forever on a
// piped input stream. (args[0] must be '-p'; the prompt is placed right after it, before any multi-value option.)
// A .cmd launcher goes through cmd.exe, which cannot carry a long multi-line argument, so it gets the prompt on stdin.
function spawnClaude(args, opts, prompt) {
  const p = cli.path || 'claude';
  if (needsShell(p)) {
    const child = spawn(quoteWin(p), args.map(quoteWin), Object.assign({ shell: true, windowsHide: true }, opts));
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
    return child;
  }
  return spawn(p, [args[0], prompt, ...args.slice(1)], Object.assign({ windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }, opts));
}
function detect(force) {
  if (cli.found && !force) return cli;
  if (!force && Date.now() - cli.checkedAt < 20000) return cli;
  cli = { found: false, path: '', version: '', checkedAt: Date.now() };
  for (const p of candidates()) {
    try {
      const r = spawnSync(needsShell(p) ? quoteWin(p) : p, ['--version'], { shell: needsShell(p), timeout: 20000, encoding: 'utf8', windowsHide: true });
      if (r.status === 0) { cli = { found: true, path: p, version: String(r.stdout || '').trim().split('\n')[0].slice(0, 60), checkedAt: Date.now() }; break; }
    } catch {}
  }
  return cli;
}
const liveAvailable = () => detect().found;
const cliInfo = (force) => { const c = detect(force); return { found: c.found, path: c.path, version: c.version }; };
function mode() {
  const m = S.db.settings.mode;
  if (m === 'demo') return 'demo';
  return liveAvailable() ? 'live' : 'demo';
}

const short = (s, n = 240) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

function buildPrompt(t, p, ws, agent) {
  const files = V.readingList(ws.id, agent);
  const team = ws.agents.filter(a => a.id !== agent.id).map(a => `- ${a.id}: ${short(a.role, 110)}`).join('\n');
  const q = (s) => `"${s}"`;
  const fb = (t.feedback || []).map(f => `- (${f.from}, ${f.ts.slice(0, 10)}) ${f.text}`).join('\n');
  return [
    `You are ${agent.name}, an agent on the "${ws.name}" team inside Roblox Game Factory, the owner's game studio app. You work alone on one task and the owner reviews the result later, so nobody can answer questions while you work.`,
    `YOUR ROLE\n${agent.role}`,
    `PROJECT: ${p.name}\n${p.brief || '(no brief written yet)'}`,
    `WORKING FOLDER: ${S.projectDir(p)}\nKeep every file you create inside this folder.\nSHARED LIBRARY (read-only unless you are the Librarian): ${S.LIBRARY_DIR}. Images, models, audio and scripts the owner imported; reuse them before making new ones. The owner's own asset collection is in its assets/ folder: one folder per asset, with asset.json giving the name, kind, looks (variants: one model file per look, e.g. Base, Gold, Ruby for rarity tiers), tags and colours. Check it first when a game needs a model, icon or sound.`,
    S.kitDir() ? `ROAUTOMATION KIT (read-only, never edit it; copy what you use into your working folder): ${S.kitDir()}
- starters/<id>/: whole playable games to fork (starter.json says what it is; read its guide.md before changing anything; base.rbxl is the world, src/ the code)
- template/: the base project new games start from; library/house/catalog.json: thousands of ready assets with Roblox ids, free for the owner's games (search it before making anything new)
- .claude/skills/: art, audio and thumbnail know-how. Ignore its tools/ folder: those need RoAutomation's own keys.` : '',
    t.chat ? chatContext(ws.id) : '',
    files.length ? `READ BEFORE YOU START (required, use the Read tool on each):\n${files.map(f => '- ' + f).join('\n')}\nEach chapter index.md lists that chapter's pages: also open the pages that match this task (not all of them).` : '',
    `YOUR TASK: ${t.title}\n${(t.detail || '').split('<cli>').join(q(CLI))}`,
    fb ? `FEEDBACK ON EARLIER ATTEMPTS (fix all of this first):\n${fb}` : '',
    `COMMANDS (run them with your shell tool, Bash or PowerShell, exactly as written):
- Progress line for the owner:      node ${q(CLI)} note "what you are doing"
- Submit work for owner review:     node ${q(CLI)} review --title "..." --summary "what it is and how you checked it" --file relative/path [--file another]
- Hand work to a teammate:          node ${q(CLI)} task --agent <id> --title "..." --detail "everything they need" [--project "<game name>"]
- Pitch a new project:              node ${q(CLI)} pitch --title "..." --body "hook, loop, why now, risks"
- Blocked and need the owner:       node ${q(CLI)} ask "one clear question"${agent.id === 'chief' ? `\n- Answer a teammate's question:      node ${q(CLI)} answer --task <task id> --text "..."\n- Suggest an update to a game:      node ${q(CLI)} pitch --kind update --project "<game name>" --title "..." --body "..."` : ''}`,
    `TEAMMATES\n${team}`,
    `RULES
- Follow the vault notes and your lessons file over your own habits.
- Do not say something works unless you ran or checked it; say what you could not verify.
- If you produced anything the owner should see, submit it with the review command before you finish.
- Finish with a short plain summary of what you did and what is left.`,
  ].filter(Boolean).join('\n\n');
}

function ev(t, kind, text, extra) {
  return S.event(Object.assign({ projectId: t.projectId, taskId: t.id, agentId: t.agentId, kind, text: short(text, 400) }, extra));
}
function setStatus(t, status, extra) {
  Object.assign(t, { status, updatedAt: S.now() }, extra);
  S.changed();
}

function handleLine(t, ws, line, acc) {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.type === 'assistant' && m.message && Array.isArray(m.message.content)) {
    for (const c of m.message.content) {
      if (c.type === 'text' && c.text.trim()) { acc.lastText = c.text; ev(t, 'say', c.text); }
      else if (c.type === 'tool_use') {
        const i = c.input || {};
        if (c.name === 'Read') {
          const noteId = V.noteIdFromPath(ws.id, i.file_path);
          if (noteId) ev(t, 'read', 'Read vault note ' + noteId, { noteId });
          else ev(t, 'tool', 'Read ' + path.basename(String(i.file_path || '')));
        } else if (c.name === 'Bash') {
          if (!String(i.command || '').includes('cli.js')) ev(t, 'tool', 'Ran: ' + short(i.command, 140));
        } else if (c.name === 'Edit' || c.name === 'Write') ev(t, 'tool', (c.name === 'Write' ? 'Wrote ' : 'Changed ') + path.basename(String(i.file_path || '')));
        else ev(t, 'tool', c.name);
      }
    }
  } else if (m.type === 'result') {
    acc.result = m.result || acc.lastText || '';
    acc.cost = Number(m.total_cost_usd) || 0;
    acc.isError = !!m.is_error;
    acc.subtype = m.subtype || '';
  }
}

function runChecks(p) {
  const checks = (p.checks || []).filter(Boolean);
  const one = (cmd) => new Promise(resolve => {
    let done = false;
    const end = (r) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const c = exec(cmd, { cwd: S.projectDir(p), maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (err, out, errOut) =>
      end(err ? { ok: false, cmd, output: short((out || '') + '\n' + (errOut || err.message), 1500) } : { ok: true }));
    const timer = setTimeout(() => { kill(c.pid); end({ ok: false, cmd, output: 'Timed out after 5 minutes.' }); }, 5 * 60 * 1000);
  });
  const job = () => checks.reduce((chain, cmd) => chain.then(res => res.ok === false ? res : one(cmd)), Promise.resolve({ ok: true }));
  const next = (checkChain.get(p.id) || Promise.resolve()).then(job, job);
  checkChain.set(p.id, next.catch(() => {}));
  return next;
}

async function finish(t, p, acc, run) {
  const current = running.get(t.id) === run;
  if (current) { running.delete(t.id); t.reservedUsd = 0; }
  if (acc.cost) {
    t.costUsd = (t.costUsd || 0) + acc.cost;
    p.spentUsd = (p.spentUsd || 0) + acc.cost;
    S.db.spendLog.push({ ts: S.now(), usd: acc.cost, projectId: p.id });
    if (S.db.spendLog.length > 5000) S.db.spendLog.splice(0, 1000);
  }
  if (!current || t.status !== 'running') { S.changed(); return; } // stopped, replaced by a newer run, or the agent asked a question
  t.result = short(acc.result, 2000);
  if (acc.failed || acc.isError) {
    const why = acc.subtype === 'error_max_budget_usd' ? 'It hit the spending limit for one task.' : (acc.error || acc.result || 'The agent stopped with an error.');
    ev(t, 'error', why);
    return setStatus(t, 'blocked', { question: 'This task failed: ' + short(why, 300) + ' Retry it, or reply with guidance.' });
  }
  if (t.meeting) saveMeeting(t, p);
  if (t.chat) { // a chat reply goes to the chat, not to review
    S.db.chats.push({ id: S.id('ch'), workspace: p.workspace, from: 'lead', text: String(acc.result || '').slice(0, 8000) || '(no reply)', ts: S.now() });
    return setStatus(t, 'done');
  }
  if ((p.checks || []).length) {
    setStatus(t, 'checking');
    ev(t, 'check', 'Running quality checks');
    const res = await runChecks(p);
    if (t.status !== 'checking') return; // stopped or cancelled while the checks ran
    if (!res.ok) {
      ev(t, 'check', 'Check failed: ' + res.cmd);
      t.feedback = t.feedback || [];
      t.feedback.push({ from: 'quality check', ts: S.now(), text: `The check \`${res.cmd}\` failed:\n${res.output}` });
      for (const r of S.db.reviews) if (r.taskId === t.id && r.status === 'pending') r.status = 'withdrawn';
      t.checkFails = (t.checkFails || 0) + 1;
      if (t.checkFails < MAX_ATTEMPTS) return setStatus(t, 'queued');
      return setStatus(t, 'blocked', { question: `Quality checks still fail after ${MAX_ATTEMPTS} attempts (${res.cmd}). Reply with guidance or cancel.` });
    }
    t.checkFails = 0;
    ev(t, 'check', 'All checks passed');
  }
  const pending = S.db.reviews.some(r => r.taskId === t.id && r.status === 'pending');
  const agent = S.agentOf(p.workspace, t.agentId);
  if (!pending && agent && agent.isLead) { ev(t, 'done', 'Finished: ' + t.title); return setStatus(t, 'done'); }
  if (!pending) {
    S.db.reviews.push({ id: S.id('rv'), taskId: t.id, projectId: p.id, agentId: t.agentId, title: t.title,
      summary: t.result || 'The agent finished without a summary.', files: [], status: 'pending', createdAt: S.now() });
  }
  ev(t, 'review', 'Sent for review: ' + t.title);
  setStatus(t, 'review');
}

function startLive(t, p, ws, agent, cap) {
  const s = S.db.settings;
  const model = s.agentModels[ws.id + ':' + agent.id] || s.model;
  const key = secrets.get('anthropic');
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
    '--max-budget-usd', cap.toFixed(2), '--allowedTools', 'Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', '--add-dir', V.VAULT_DIR, '--add-dir', S.LIBRARY_DIR];
  // On Windows without Git for Windows, Claude Code runs shell commands through its PowerShell tool instead of Bash.
  if (WIN) args.splice(args.indexOf('Grep') + 1, 0, 'PowerShell');
  // Roblox Studio's built-in MCP server and Blender's MCP server, once connected to Claude Code on this PC.
  const tools = agent.tools || [];
  if (tools.includes('studio')) args.splice(args.indexOf('Grep') + 1, 0, 'mcp__Roblox_Studio');
  if (tools.includes('blender')) args.splice(args.indexOf('Grep') + 1, 0, 'mcp__blender');
  if (V.skillsDir(ws)) args.push('--add-dir', V.skillsDir(ws));
  if (S.kitDir()) args.push('--add-dir', S.kitDir());
  if (model) args.push('--model', model);
  const child = spawnClaude(args, {
    cwd: S.projectDir(p),
    env: Object.assign({}, process.env, key ? { ANTHROPIC_API_KEY: key } : {}, { NIGHTSHIFT_URL: `http://127.0.0.1:${port}`, NIGHTSHIFT_TOKEN: s.token, NIGHTSHIFT_TASK: t.id }),
  }, buildPrompt(t, p, ws, agent));
  const acc = {}, run = { child };
  running.set(t.id, run);
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  let buf = '', err = '';
  child.stdout.on('data', d => {
    buf += d;
    let i; while ((i = buf.indexOf('\n')) >= 0) { handleLine(t, ws, buf.slice(0, i), acc); buf = buf.slice(i + 1); }
  });
  child.stderr.on('data', d => { err = (err + d).slice(-2000); });
  child.on('error', e => { acc.failed = true; acc.error = 'Could not start the agent: ' + e.message; finish(t, p, acc, run); });
  child.on('close', code => {
    if (buf.trim()) handleLine(t, ws, buf, acc);
    if (code !== 0 && acc.result === undefined) { acc.failed = true; acc.error = short(err, 400) || 'The agent exited with code ' + code; }
    finish(t, p, acc, run);
  });
}

// ---- Free Cloudflare credits (Workers AI) ----
// A text-only model: it cannot run tools or edit files, so it is only used for agents whose work is a written
// document. It is tried first; when the free daily allowance runs out (or it fails) the task moves to Claude.
const utcDay = () => new Date().toISOString().slice(0, 10);
let cfUsedUpDay = '';
const cfReady = () => !!(S.db.settings.cfAccountId && secrets.get('cloudflare'));
const cfUsedUp = () => cfUsedUpDay === utcDay(); // the allowance resets at midnight UTC
const cfUrl = () => (S.db.settings.cfBaseUrl || `https://api.cloudflare.com/client/v4/accounts/${S.db.settings.cfAccountId}/ai/v1`) + '/chat/completions';

async function cfChat(messages, maxTokens, signal) {
  const r = await fetch(cfUrl(), { method: 'POST', signal,
    headers: { Authorization: 'Bearer ' + secrets.get('cloudflare'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: S.db.settings.cfModel, messages, max_tokens: maxTokens }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = (j.errors && j.errors[0]) || j.error || {};
    const msg = String(e.message || j.message || 'HTTP ' + r.status);
    throw Object.assign(new Error(msg), { quota: e.code === 3036 || /daily free allocation/i.test(msg) });
  }
  const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  if (!text || !String(text).trim()) throw new Error('It returned an empty reply');
  return String(text);
}

async function startText(t, p, ws, agent, cap, live) {
  const run = { abort: new AbortController() };
  running.set(t.id, run);
  const mine = () => running.get(t.id) === run && t.status === 'running';
  try {
    let room = 48000, docs = '';
    for (const f of V.readingList(ws.id, agent)) {
      const text = fs.readFileSync(f, 'utf8');
      if (text.length > room) continue;
      room -= text.length; docs += `\n\n===== ${path.basename(f)} =====\n${text}`;
      const noteId = V.noteIdFromPath(ws.id, f);
      if (noteId) ev(t, 'read', 'Read vault note ' + noteId, { noteId });
    }
    const fb = (t.feedback || []).map(f => `- (${f.from}) ${f.text}`).join('\n');
    const text = await cfChat([
      { role: 'system', content: `You are ${agent.name}, an agent on the "${ws.name}" team. ${agent.role}\nYou cannot run tools, edit files or hand work to anyone. Reply with the finished document only, in markdown, starting with a # title. Follow the reference notes over your own habits. Do not claim anything you could not verify; say what is an assumption.` },
      { role: 'user', content: `PROJECT: ${p.name}\n${p.brief || ''}\n\nYOUR TASK: ${t.title}\n${t.detail || ''}${fb ? '\n\nFEEDBACK ON EARLIER ATTEMPTS (fix all of this):\n' + fb : ''}\n\nREFERENCE NOTES:${docs || ' (none)'}` },
    ], 4000, AbortSignal.any([run.abort.signal, AbortSignal.timeout(180000)]));
    if (!mine()) return;
    const rel = 'deliverables/' + t.id + '.md';
    fs.mkdirSync(path.join(S.projectDir(p), 'deliverables'), { recursive: true });
    fs.writeFileSync(path.join(S.projectDir(p), rel), text);
    ev(t, 'tool', 'Wrote ' + t.id + '.md using free Cloudflare credits');
    S.db.reviews.push({ id: S.id('rv'), taskId: t.id, projectId: p.id, agentId: t.agentId, title: t.title,
      summary: 'Written with free Cloudflare credits (a smaller model than Claude, so check it carefully).\n\n' + short(text, 600), files: [rel], status: 'pending', createdAt: S.now() });
    finish(t, p, { result: short(text, 600), cost: 0 }, run);
  } catch (e) {
    if (!mine()) return; // stopped or cancelled
    running.delete(t.id);
    if (e.quota) {
      cfUsedUpDay = utcDay();
      once('cf-' + cfUsedUpDay, () => S.event({ kind: 'budget', text: 'Free Cloudflare credits are used up for today. Using Claude until they reset at midnight UTC.' }));
    } else ev(t, 'note', `Cloudflare could not do this task (${short(e.message, 140)}). Switching to Claude.`);
    if (live && cap >= 0.05) return startLive(t, p, ws, agent, cap);
    setStatus(t, 'blocked', { question: 'Cloudflare could not do this task and Claude is not available to take over (not installed, or the budget is used up). Retry later or cancel.' });
  }
}

// Demo mode: no AI runs. It walks the same pipeline with clearly labelled placeholder output
// so the control room can be tried before agents are connected.
function startDemo(t, p, ws, agent) {
  const timers = [], run = { timers };
  running.set(t.id, run);
  const at = (ms, fn) => timers.push(setTimeout(() => { if (running.get(t.id) === run && t.status === 'running') fn(); }, ms));
  const files = V.readingList(ws.id, agent).slice(0, 3);
  files.forEach((f, i) => at(700 + i * 900, () => ev(t, 'read', 'Read vault note ' + V.noteIdFromPath(ws.id, f), { noteId: V.noteIdFromPath(ws.id, f) })));
  const base = 900 + files.length * 900;
  t.ranInDemo = true;
  at(base, () => ev(t, 'say', S.db.settings.mode === 'demo' ? 'Demo mode is switched on in Settings, so no AI agent ran.' : 'Demo mode: Claude Code was not found on this computer, so no AI agent ran. See Settings.', { demo: true }));
  if (agent.isLead) {
    const mates = ws.agents.filter(a => !a.isLead).slice(0, 2);
    mates.forEach((a, i) => at(base + 900 + i * 700, () => {
      S.db.tasks.push(Object.assign(newTask(p.id, a.id, `Demo task for ${a.name}`, 'Placeholder handed out by the Lead in demo mode.', 'lead'), { demo: true }));
      ev(t, 'handoff', `Handed work to ${a.name}`);
      S.changed();
    }));
    at(base + 2800, () => finish(t, p, { result: 'Demo: handed out two placeholder tasks.', cost: 0 }, run));
  } else {
    at(base + 1200, () => {
      const rel = path.join('deliverables', t.id + '.md');
      fs.mkdirSync(path.join(S.projectDir(p), 'deliverables'), { recursive: true });
      fs.writeFileSync(path.join(S.projectDir(p), rel), `# ${t.title}\n\nDEMO PLACEHOLDER. No AI agent ran, so no real work was done.\n\nWhy: the app could not find Claude Code on this computer. A Claude API key on its own is not enough; Claude Code must be installed too.\nFix: open Settings in the app and follow the checklist at the top, then press "Clear demo work".\n`);
      ev(t, 'tool', 'Wrote ' + t.id + '.md');
      S.db.reviews.push({ id: S.id('rv'), taskId: t.id, projectId: p.id, agentId: t.agentId, title: t.title,
        summary: 'Demo placeholder: Claude Code was not found on this computer, so no AI agent ran. Open Settings to fix it, then clear demo work.', files: [rel.split(path.sep).join('/')], status: 'pending', createdAt: S.now(), demo: true });
    });
    at(base + 2200, () => finish(t, p, { result: 'Demo placeholder. No real work was done.', cost: 0 }, run));
  }
}

function newTask(projectId, agentId, title, detail, createdBy) {
  return { id: S.id('tk'), projectId, agentId, title: short(title, 160), detail: String(detail || ''), status: 'queued',
    attempts: 0, feedback: [], costUsd: 0, createdBy: createdBy || 'owner', createdAt: S.now(), updatedAt: S.now() };
}

const notified = new Set();
function once(key, fn) { if (!notified.has(key)) { notified.add(key); fn(); } }

// Money already promised to tasks that are still running, so parallel tasks cannot overshoot a limit together.
const reserved = (filter) => S.db.tasks.filter(o => o.status === 'running' && filter(o)).reduce((a, o) => a + (o.reservedUsd || 0), 0);

let ticking = false;
async function tick() {
  if (ticking) return;
  ticking = true;
  try { await tickOnce(); } finally { ticking = false; }
}
async function tickOnce() {
  try { chiefSchedule(); } catch (e) { console.error('chief schedule:', e.message); }
  const s = S.db.settings;
  const queued = S.db.tasks.filter(t => t.status === 'queued');
  if (!queued.length) return;
  const live = mode() === 'live';
  const capOn = s.nightlyCapUsd > 0;
  if (live && capOn && S.spentToday() >= s.nightlyCapUsd) {
    return once('night-' + S.now().slice(0, 10) + '-' + s.nightlyCapUsd, () => S.event({ kind: 'budget', text: `Daily spending cap of $${s.nightlyCapUsd} reached. Agents are paused until tomorrow or until you raise it in Settings.` }));
  }
  for (const t of queued) {
    if (running.size >= s.maxParallel) break;
    if (t.status !== 'queued' || running.has(t.id)) continue;
    const p = S.project(t.projectId);
    if (!p || p.paused) continue;
    const busy = S.db.tasks.some(o => o.id !== t.id && o.projectId === t.projectId && (o.status === 'checking' || (o.agentId === t.agentId && o.status === 'running')));
    if (busy) continue;
    const ws = S.workspace(p.workspace), agent = S.agentOf(p.workspace, t.agentId);
    if (!agent) { setStatus(t, 'blocked', { question: 'This agent no longer exists. Cancel the task.' }); continue; }
    let cap = 0;
    if (live) {
      if ((p.spentUsd || 0) >= p.budgetUsd) {
        once('budget-' + p.id + '-' + p.budgetUsd, () => S.event({ projectId: p.id, kind: 'budget', text: `${p.name} has used its $${p.budgetUsd} budget. Its agents are paused until you raise it.` }));
        continue;
      }
      const left = [PER_TASK_CAP, p.budgetUsd - (p.spentUsd || 0) - reserved(o => o.projectId === p.id)];
      if (capOn) left.push(s.nightlyCapUsd - S.spentToday() - reserved(() => true));
      cap = Math.min(...left);
      if (cap < 0.05) continue; // the rest of the budget is promised to tasks still running
    }
    fs.mkdirSync(S.projectDir(p), { recursive: true });
    if (ws.hasMarket && (agent.id === 'pulse' || agent.id === 'chief')) {
      try { fs.writeFileSync(path.join(S.projectDir(p), 'market-data.json'), JSON.stringify(market.view(await market.get()), null, 1)); } catch {}
      if (t.status !== 'queued' || running.has(t.id)) continue;
    }
    t.attempts = (t.attempts || 0) + 1;
    t.reservedUsd = cap;
    setStatus(t, 'running', { startedAt: S.now(), question: undefined });
    ev(t, 'start', (t.attempts > 1 ? `Attempt ${t.attempts}: ` : 'Started: ') + t.title);
    const freeFirst = s.mode !== 'demo' && agent.writer && s.agentFreeFirst[ws.id + ':' + agent.id] && cfReady() && !cfUsedUp();
    if (freeFirst) startText(t, p, ws, agent, cap, live);
    else if (live) startLive(t, p, ws, agent, cap); else startDemo(t, p, ws, agent);
  }
}

function stop(t, sync) {
  const r = running.get(t.id);
  if (!r) return;
  running.delete(t.id);
  t.reservedUsd = 0;
  if (r.timers) r.timers.forEach(clearTimeout);
  if (r.abort) r.abort.abort();
  if (r.child && r.child.pid) kill(r.child.pid, sync);
}

// ---- The Chief's day ----
// Free all day: market data is fetched every 30 minutes (no AI). AI is used twice a day: a study session before
// the meeting (our games against the market, update ideas) and the meeting itself (reports, answers, 3 ideas).
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// One HQ project per workspace: the Chief's sessions, chat with the Lead and import sorting run there, with their own budget.
function desk(wsId = 'roblox') {
  let p = S.db.projects.find(x => x.workspace === wsId && x.desk);
  if (!p) {
    p = { id: S.id('pj'), workspace: wsId, name: 'Studio HQ', desk: true, brief: 'Where the Chief runs the market desk and the morning meeting, the Lead answers the owner in chat, and the Librarian files imported notes.', budgetUsd: S.db.settings.chiefBudgetUsd || 5, spentUsd: 0, paused: false, checks: [], createdAt: S.now() };
    S.db.projects.push(p);
  }
  fs.mkdirSync(S.projectDir(p), { recursive: true });
  return p;
}
// What the team did in the last day, plus questions waiting on an answer. Written for the Chief to read.
function teamReport(desk) {
  const since = Date.now() - 864e5, ws = S.workspace('roblox');
  const name = (id) => (ws.agents.find(a => a.id === id) || { name: id }).name;
  const projects = S.db.projects.filter(p => p.workspace === 'roblox' && !p.desk);
  let out = `# Team report, ${localDay()}\n\n## Games in progress\n`;
  for (const p of projects) {
    const ts = S.db.tasks.filter(t => t.projectId === p.id);
    fs.mkdirSync(S.projectDir(p), { recursive: true });
    out += `\n### ${p.name}${p.paused ? ' (paused)' : ''}\n${(p.brief || '').slice(0, 400)}\n`;
    out += `Folder: ${S.projectDir(p)}\nTasks: ${ts.filter(t => t.status === 'done').length} done, ${ts.filter(t => ['queued', 'running', 'checking'].includes(t.status)).length} open, ${ts.filter(t => t.status === 'blocked').length} waiting on an answer.\n`;
    for (const t of ts.filter(t => Date.parse(t.updatedAt) > since)) out += `- ${name(t.agentId)}: ${t.title} (${t.status})${t.result ? ' -> ' + short(t.result, 220) : ''}\n`;
  }
  out += '\n## The team (last 24 hours)\n';
  for (const ag of ws.agents.filter(a => a.id !== 'chief')) {
    const mine = S.db.tasks.filter(t => t.agentId === ag.id && projects.some(p => p.id === t.projectId));
    const did = mine.filter(t => t.status === 'done' && Date.parse(t.updatedAt) > since), open = mine.filter(t => ['queued', 'running', 'checking', 'review'].includes(t.status)), stuck = mine.filter(t => t.status === 'blocked');
    out += `- ${ag.id} (${ag.name}): did ${did.length ? did.map(t => t.title).slice(0, 4).join('; ') : 'nothing'}; next ${open.length ? open.map(t => t.title).slice(0, 3).join('; ') : 'nothing queued'}${stuck.length ? '; stuck on ' + stuck.map(t => short(t.question || t.title, 120)).join('; ') : ''}\n`;
  }
  out += '\n## Open questions from the team\n';
  const qs = S.db.tasks.filter(t => t.status === 'blocked' && t.question && projects.some(p => p.id === t.projectId));
  out += qs.length ? qs.map(t => `- task ${t.id} (${name(t.agentId)}, ${S.project(t.projectId).name}): ${t.question}`).join('\n') : '- none';
  fs.writeFileSync(path.join(S.projectDir(desk), 'team-report.md'), out + '\n');
}
function chiefSchedule() {
  const s = S.db.settings, ws = S.workspace('roblox');
  if (!s.chiefEnabled || !ws || !ws.agents.some(a => a.id === 'chief') || mode() !== 'live') return;
  const [h, m] = String(s.meetingAt || '08:30').split(':').map(Number), now = new Date(), day = localDay(now);
  const meeting = new Date(now); meeting.setHours(h, m, 0, 0);
  const study = new Date(meeting.getTime() - (s.studyMinutesBefore || 90) * 60000);
  s.chiefRuns = s.chiefRuns || {};
  const queue = (key, title, detail, extra) => {
    if (s.chiefRuns[key] === day) return;
    s.chiefRuns[key] = day;
    const hq = desk();
    teamReport(hq);
    S.db.tasks.push(Object.assign(newTask(hq.id, 'chief', title, detail, 'schedule'), extra || {}));
    S.event({ projectId: hq.id, agentId: 'chief', kind: 'start', text: 'Scheduled: ' + title });
    S.changed();
  };
  // Only today's slots, and never a missed one from hours ago (the PC may have been off).
  if (now >= study && now - study < 3 * 36e5) queue('study', `Study our games against the market (${day})`,
    'Read team-report.md and market-data.json in your folder. For every game in progress, open its folder and decide what update would help it most given what is trending now. Send each as an update idea: node <cli> pitch --kind update --project "<exact game name>" --title "..." --body "what to add, why now, evidence from the data". At most two per game. Then write study-notes.md with what you found and submit it for review.');
  if (now >= meeting && now - meeting < 3 * 36e5) queue('meeting', `Morning meeting (${day})`, MEETING, { meeting: true });
}
const MEETING = `You chair the team's morning meeting. Read team-report.md and market-data.json in your folder, and study-notes.md if it is there. Speak for each teammate from the report; do not run them.
1) Answer every open question in the report: node <cli> answer --task <id> --text "your answer, based on the market data and the vault".
2) Pitch exactly three new game ideas with the pitch command: hook, core loop, why now (cite the data), and what could kill it.
3) Write meeting.json in your folder, exactly this shape (plain JSON, no comments):
{"summary": "two sentences: the state of the studio today",
 "market": ["3-5 bullets: what moved in the market and why it matters to us"],
 "games": [{"name": "exact game name from the report", "status": "one line", "today": "the single most useful thing to do today"}],
 "standups": [{"agent": "agent id from the report", "did": "one line", "next": "one line", "blocker": "one line or empty"}],
 "decisions": ["what the team decided, one line each"],
 "actions": [{"agent": "agent id", "game": "exact game name, or empty for studio work", "title": "short task title", "detail": "what to do and how to check it"}],
 "ideas": ["your three pitch titles"]}
Give at most 6 actions, only ones worth paying for today. They are proposals: the owner approves them before anyone starts.
4) Also write meeting-notes.md, the same meeting as readable notes, and submit it for review.`;
// The owner presses "Start a meeting now": same meeting, outside the schedule.
function meetingNow() {
  if (mode() !== 'live') throw new Error('Meetings need live agents. Open Settings and follow the checklist.');
  if (S.db.tasks.some(t => t.meeting && ['queued', 'running', 'checking'].includes(t.status))) throw new Error('A meeting is already on.');
  const hq = desk(); teamReport(hq);
  const t = Object.assign(newTask(hq.id, 'chief', `Meeting (${localDay()}, called by you)`, MEETING, 'owner'), { meeting: true });
  S.db.tasks.push(t); S.event({ projectId: hq.id, agentId: 'chief', kind: 'start', text: 'Meeting called' }); S.changed();
  return t;
}
// The Chief's meeting.json becomes a meeting record the app shows; anything malformed is dropped, never trusted.
function saveMeeting(t, p) {
  const f = path.join(S.projectDir(p), 'meeting.json');
  let m; try { m = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return; }
  try { fs.renameSync(f, path.join(S.projectDir(p), `meeting-${localDay()}-${t.id}.json`)); } catch {}
  const str = (x, n) => String(x == null ? '' : x).slice(0, n), arr = (x, n) => Array.isArray(x) ? x.slice(0, n) : [];
  const ws = S.workspace(p.workspace), ids = new Set(ws.agents.map(a => a.id));
  S.db.meetings = S.db.meetings || [];
  S.db.meetings.push({ id: S.id('mt'), workspace: p.workspace, taskId: t.id, day: localDay(), ts: S.now(), summary: str(m.summary, 600),
    market: arr(m.market, 6).map(x => str(x, 300)), decisions: arr(m.decisions, 10).map(x => str(x, 300)), ideas: arr(m.ideas, 5).map(x => str(x, 160)),
    games: arr(m.games, 20).map(g => ({ name: str(g && g.name, 80), status: str(g && g.status, 240), today: str(g && g.today, 240) })),
    standups: arr(m.standups, 20).filter(x => x && ids.has(x.agent)).map(x => ({ agent: x.agent, did: str(x.did, 240), next: str(x.next, 240), blocker: str(x.blocker, 240) })),
    actions: arr(m.actions, 6).filter(x => x && ids.has(x.agent) && x.title).map(x => ({ agent: x.agent, game: str(x.game, 80), title: str(x.title, 140), detail: str(x.detail, 1500), state: 'proposed' })) });
  if (S.db.meetings.length > 60) S.db.meetings.splice(0, S.db.meetings.length - 60);
}

// The conversation the Lead sees when it replies in chat.
function chatContext(wsId) {
  const msgs = S.db.chats.filter(c => c.workspace === wsId).slice(-20);
  const hq = desk(wsId);
  return `THIS TASK IS A CHAT WITH THE OWNER. Your final message is sent to the owner as your chat reply, so write it as a short, plain chat message (no headings). Do the work yourself only if it is quick; otherwise hand tasks to the team with the task command (use --project to put them in the right game) and say what you started. Pictures are files in ${S.projectDir(hq)}; look at them with the Read tool.\n\nCONVERSATION (oldest first):\n` +
    msgs.map(c => `${c.from === 'owner' ? 'OWNER' : 'YOU'}: ${c.text}${(c.images || []).length ? '\n  [pictures: ' + c.images.join(', ') + ']' : ''}`).join('\n');
}

// ---- My Games: public stats from Roblox, refreshed with the market (no AI) ----
async function refreshGames() {
  const games = S.db.games || [];
  if (!games.length) return;
  const ids = games.map(g => g.universeId).join(',');
  const [info, votes] = await Promise.all([market.getJson('https://games.roblox.com/v1/games?universeIds=' + ids), market.getJson('https://games.roblox.com/v1/games/votes?universeIds=' + ids).catch(() => ({ data: [] }))]);
  const now = Date.now();
  for (const g of games) {
    const i = (info.data || []).find(x => x.id === g.universeId), v = (votes.data || []).find(x => x.id === g.universeId);
    if (!i) continue;
    Object.assign(g, { name: i.name, placeId: i.rootPlaceId, playing: i.playing, visits: i.visits, favourites: i.favoritedCount, created: i.created, updated: i.updated, up: v ? v.upVotes : g.up, down: v ? v.downVotes : g.down, checkedAt: S.now() });
    g.history = (g.history || []).filter(([t]) => now - t < 7 * 864e5).concat([[now, i.playing]]); // a week of 30-minute readings
  }
  S.changed();
}

function boot(p) {
  port = p;
  setTimeout(() => refreshGames().catch(() => {}), 8000); setInterval(() => refreshGames().catch(() => {}), 30 * 60000);
  // Free market history all day, so growth figures exist when the Chief studies them.
  const poll = () => market.get(true).catch(() => {});
  setTimeout(poll, 5000); setInterval(poll, 30 * 60000);
  for (const t of S.db.tasks) if (t.status === 'running' || t.status === 'checking') { t.status = 'queued'; t.attempts = Math.max(0, (t.attempts || 1) - 1); }
  setInterval(() => tick().catch(e => console.error('runner:', e.message)), 1500);
}

// One tiny real request, so the owner can see whether Claude Code is installed and signed in (or using the saved key).
function testAgents() {
  return new Promise(resolve => {
    const c = detect(true);
    if (!c.found) return resolve({ ok: false, step: 'install', message: 'Claude Code was not found on this computer.' });
    const key = secrets.get('anthropic');
    // The cheapest model is enough to prove Claude Code is installed and signed in.
    const args = ['-p', '--output-format', 'json', '--max-budget-usd', '0.25', '--model', 'claude-haiku-5-5', '--allowedTools', 'Read'];
    let out = '', err = '', done = false;
    const end = (r) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    let child;
    try { child = spawnClaude(args, { cwd: os.tmpdir(), env: Object.assign({}, process.env, key ? { ANTHROPIC_API_KEY: key } : {}) }, 'Reply with the single word: ready'); }
    catch (e) { return resolve({ ok: false, step: 'run', message: 'Claude Code could not be started: ' + e.message }); }
    const timer = setTimeout(() => { kill(child.pid); const said = short(err || out, 300); end({ ok: false, step: 'run', message: 'Claude Code did not answer within 2 minutes.' + (said ? ' Last thing it printed: ' + said : ' It printed nothing.') }); }, 120000);
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { err = (err + d).slice(-3000); });
    child.on('error', e => end({ ok: false, step: 'run', message: 'Claude Code could not be started: ' + e.message }));
    child.on('close', code => {
      let j = null; try { j = JSON.parse(out.trim().split('\n').pop()); } catch {}
      const why = j && !j.result && j.subtype ? ({ error_max_budget_usd: 'It stopped at the test spending limit before answering.', error_max_turns: 'It ran out of turns before answering.' }[j.subtype] || 'It stopped early (' + j.subtype + ').') : '';
      const text = short(why || (j && j.result) || err || out, 400);
      if (code === 0 && j && !j.is_error && j.result) return end({ ok: true, via: key ? 'your saved API key' : 'the Claude login on this computer', reply: short(j.result, 80), costUsd: Number(j.total_cost_usd) || 0 });
      const auth = /log ?in|auth|api key|credential|401|403|invalid.*key|unauthori/i.test(text);
      end({ ok: false, step: auth ? 'signin' : 'run', message: text || ('Claude Code exited with code ' + code) });
    });
  });
}

// Removes what demo mode produced, so the owner starts clean once agents are live.
// Tasks the owner asked for go back to the queue (or wait, if agents are still not live); placeholder tasks are deleted.
function clearDemo() {
  const db = S.db, live = mode() === 'live';
  const isPlaceholderTask = (t) => t.demo || /^Demo task for /.test(t.title || '');
  const ranInDemo = (t) => t.ranInDemo || /^Demo/.test(t.result || '');
  const removeIds = new Set(db.tasks.filter(isPlaceholderTask).map(t => t.id));
  let requeued = 0;
  for (const t of db.tasks) {
    if (removeIds.has(t.id) || !ranInDemo(t) || ['running', 'checking'].includes(t.status)) continue;
    Object.assign(t, { status: live ? 'queued' : 'stopped', attempts: 0, result: undefined, ranInDemo: false, question: undefined, updatedAt: S.now() });
    requeued++;
  }
  const before = db.reviews.length;
  db.reviews = db.reviews.filter(r => !(r.demo || removeIds.has(r.taskId) || /^Demo placeholder/.test(r.summary || '')));
  const reviews = before - db.reviews.length;
  db.tasks = db.tasks.filter(t => !removeIds.has(t.id));
  db.events = db.events.filter(e => !(e.demo || removeIds.has(e.taskId) || (e.kind === 'say' && /^Demo mode/.test(e.text || ''))));
  S.changed();
  return { removedTasks: removeIds.size, removedReviews: reviews, requeued, live };
}

module.exports = { meetingNow, desk, refreshGames, boot, stop, mode, newTask, ev, setStatus, liveAvailable, cliInfo, testAgents, clearDemo, running, cfReady, cfUsedUp, cfChat };
