/* Roblox Game Factory UI. Vanilla JS: state comes from /api/state, live updates over server-sent events. */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + (Number(n) || 0).toFixed(2);
const ago = (iso) => { const s = (Date.now() - new Date(iso)) / 1000; return s < 45 ? 'now' : s < 3600 ? Math.round(s / 60) + 'm' : s < 86400 ? Math.round(s / 3600) + 'h' : new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  meeting: ic('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="4" r="1.6"/><circle cx="12" cy="20" r="1.6"/><circle cx="4.5" cy="8" r="1.6"/><circle cx="19.5" cy="8" r="1.6"/><circle cx="4.5" cy="16" r="1.6"/><circle cx="19.5" cy="16" r="1.6"/>'),
  village: ic('<path d="M3 21h18M5 21v-8l4-3 4 3v8M13 21v-6l3-2 3 2v6"/><path d="M8 8l1-5 1 5M17 10l1-4 1 4"/>'),
  chat: ic('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>'),
  library: ic('<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="16" rx="1"/><path d="M17 5l3.5 1-3.5 14"/>'),
  games: ic('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.500 12.500h3"/><circle cx="16" cy="11.500" r="1"/><circle cx="18" cy="13.500" r="1"/>'),
  home: ic('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  team: ic('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.4"/><path d="M16 14.200c3 .2 5 2.5 5 5.8"/>'),
  tasks: ic('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>'),
  review: ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  projects: ic('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  vault: ic('<circle cx="12" cy="12" r="2"/><circle cx="5" cy="6" r="1.5"/><circle cx="19" cy="7" r="1.5"/><circle cx="6" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/><path d="M10.5 10.700L6.2 7M13.7 11l4-3.200M10.6 13.400L7 17M13.5 13.400l3.5 3.5"/>'),
  market: ic('<path d="M4 19V5M4 19h16M8 15v-4M12 15V8M16 15v-6"/>'),
  settings: ic('<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.300l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.2-1.300L14 3h-4l-.4 2.400a7 7 0 0 0-2.2 1.300l-2.3-.9-2 3.4 2 1.500a7 7 0 0 0 0 2.600l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.2 1.300L10 21h4l.4-2.400a7 7 0 0 0 2.2-1.300l2.3.9 2-3.4-2-1.500c.1-.4.1-.9.1-1.300z"/>'),
  more: ic('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
};

let village = null, villagePick = null, libList = null, starters = null, pendingPics = [];
let shelf = { q: '', kind: '', status: '', off: 0, data: null, busy: false };
let mine = null, mineQ = '', mineKind = '', rec = null, recBase = '';
let ST = null, wsId = localStorage.getItem('ns_ws') || '', route = 'home', dirty = false;
let reviewTab = 'pending', marketSort = '', marketData = null, marketErr = '', galaxy = null, vaultGraph = null, openNote = null, access = null;
const ws = () => ST.workspaces.find(w => w.id === wsId) || ST.workspaces[0];
const agent = (id) => ws().agents.find(a => a.id === id) || { id, name: id || 'System', color: '#667085' };
const proj = (id) => ST.projects.find(p => p.id === id) || { name: 'Unknown project' };
const avatar = (a, cls = '') => `<span class="av ${cls}" style="--c:${a.color};background:${a.color}">${esc(a.name[0])}</span>`;

function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', err ? 5000 : 2400); }
async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const act = (fn) => fn().catch(e => toast(e.message, true));
async function load() {
  ST = await api('/api/state?ws=' + encodeURIComponent(wsId));
  if (!ST.workspaces.some(w => w.id === wsId)) wsId = ST.workspaces[0].id;
  if (route === 'market' && !ws().hasMarket) route = 'home';
  render();
}

/* ---------- counts shared by nav and home ---------- */
function counts() {
  const pending = ST.reviews.filter(r => r.status === 'pending');
  const blocked = ST.tasks.filter(t => t.status === 'blocked');
  const working = ST.tasks.filter(t => t.status === 'running' || t.status === 'checking');
  const pitches = ST.pitches.filter(p => p.status === 'new');
  return { pending, blocked, working, pitches, needs: pending.length + blocked.length + pitches.length };
}

/* ---------- shell ---------- */
function renderShell() {
  const w = ws(), c = counts();
  $('#wsBtn').innerHTML = `<span><b>${esc(w.name)}</b><small>${esc(w.tagline)}</small></span><span class="faint">⌄</span>`;
  $('#wsMenu').innerHTML = ST.workspaces.map(x => `<button data-ws="${x.id}" aria-current="${x.id === w.id}"><b>${esc(x.name)}</b> <span class="dim">· ${esc(x.tagline)}</span></button>`).join('');
  const items = [
    ['home', 'Home', c.needs ? `<span class="count hot">${c.needs}</span>` : ''],
    ['village', 'Village', ''],
    ['meeting', 'Meetings', ST.tasks.some(t => t.meeting && ['queued', 'running', 'checking'].includes(t.status)) ? '<span class="count live">on</span>' : ((ST.meetings || []).slice(-1)[0] || { actions: [] }).actions.some(x => x.state === 'proposed') ? '<span class="count hot">!</span>' : ''],
    ['chat', 'Lead chat', ST.tasks.some(t => t.chat && ['queued', 'running'].includes(t.status)) ? '<span class="count live">…</span>' : ''],
    ['team', 'Team', c.working.length ? `<span class="count live">${c.working.length}</span>` : ''],
    ['tasks', 'Tasks', ''],
    ['review', 'Review', c.pending.length ? `<span class="count hot">${c.pending.length}</span>` : ''],
    ['projects', 'Projects', c.pitches.length ? `<span class="count">${c.pitches.length}</span>` : ''],
    ['games', 'My games', ''],
    ['vault', 'Brain', ''],
    ['library', 'Library', ''],
    ...(w.hasMarket ? [['market', 'Market', '']] : []),
    ['settings', 'Settings', ''],
  ];
  const link = ([id, label, badge]) => `<a href="#${id}" data-k="${id}" ${route === id ? 'aria-current="page"' : ''}><i class="chip">${ICON[id]}</i><span>${label}</span>${badge}</a>`;
  $('#nav').innerHTML = `<div class="group">Workspace</div>` + items.slice(0, 9).map(link).join('') + `<div class="group">Knowledge</div>` + items.slice(9).map(link).join('');
  const main = ['home', 'chat', 'review', 'games', 'vault'];
  $('#tabbar').innerHTML = items.filter(i => main.includes(i[0])).map(link).join('') + `<a href="#" data-k="more" data-act="more"><i class="chip">${ICON.more}</i><span>More</span></a>`;
  const live = ST.mode === 'live';
  $('#sideFoot').innerHTML = `<span class="pill ${live ? 'live' : 'demo'}"><span class="dot ${c.working.length ? 'pulse' : ''}"></span>${live ? 'Agents live' : 'Demo mode'}</span>
    <span>${c.working.length} working · ${money(ST.spentToday)} today</span>
    ${ST.settings.nightlyCapUsd ? `<div class="bar energy" title="Today's spending against your daily cap"><i style="width:${Math.min(100, 100 * ST.spentToday / ST.settings.nightlyCapUsd)}%"></i></div>` : ''}
    <div class="crew">${ws().agents.map(a => `<span class="av ${c.working.some(t => t.agentId === a.id) ? 'on' : ''}" style="--c:${a.color};background:${a.color}" title="${esc(a.name)}">${esc(a.name[0])}</span>`).join('')}</div>`;
}

function setTop(title, sub, actions = '') {
  const live = ST.mode === 'live';
  $('#top').innerHTML = `<div class="grow"><h1>${esc(title)}</h1><p>${sub}</p></div>
    ${live ? '' : '<a href="#settings" class="pill demo" title="No AI is running. Open Settings to see why.">Demo mode</a>'}${actions}`;
}

/* ---------- views ---------- */
function feedItem(e) {
  const a = agent(e.agentId);
  return `<li class="k-${e.kind}">${avatar(a)}<div><span class="who">${esc(a.name)}</span> <span class="faint">${e.projectId ? '· ' + esc(proj(e.projectId).name) : ''}</span><div class="what">${esc(e.text)}</div></div><time>${ago(e.ts)}</time></li>`;
}

function viewHome() {
  const c = counts(), s = ST.settings;
  setTop(`${ws().name}`, `${c.working.length} agent${c.working.length === 1 ? '' : 's'} working across ${ST.projects.length} project${ST.projects.length === 1 ? '' : 's'}`,
    `<button class="btn" data-act="newTask">New task</button><button class="btn primary" data-act="newProject">New project</button>`);
  if (!ST.projects.length) return `<div class="card"><div class="empty" style="padding:56px 20px"><b style="font-size:17px">Nothing running yet</b>
    Create a project, write a short brief, and the Lead will break it into tasks for the team.<br><br><button class="btn primary" data-act="newProject">Start the first project</button></div></div>`;
  const needs = [
    ...c.blocked.map(t => `<div class="need"><div class="row">${avatar(agent(t.agentId))}<div class="grow"><b>${esc(t.title)}</b><div class="dim">${esc(agent(t.agentId).name)} · ${esc(proj(t.projectId).name)}</div></div></div>
      <div>${esc(t.question || 'This task is waiting on you.')}</div><div class="row"><button class="btn small primary" data-act="reply" data-id="${t.id}">Reply</button><button class="btn small" data-act="taskAct" data-do="retry" data-id="${t.id}">Retry as is</button><button class="btn small ghost" data-act="taskAct" data-do="cancel" data-id="${t.id}">Cancel task</button></div></div>`),
    ...c.pending.slice(0, 6).map(r => `<div class="need"><div class="row">${avatar(agent(r.agentId))}<div class="grow"><b>${esc(r.title)}</b><div class="dim">${esc(agent(r.agentId).name)} finished this · ${esc(proj(r.projectId).name)}</div></div><button class="btn small primary" data-act="openReview" data-id="${r.id}">Review</button></div></div>`),
    ...c.pitches.map(p => `<div class="need"><div class="row">${avatar(agent(p.agentId))}<div class="grow"><b>Pitch: ${esc(p.title)}</b><div class="dim">from ${esc(agent(p.agentId).name)}</div></div><a class="btn small" href="#projects">Read</a></div></div>`),
  ];
  const events = ST.events.slice(-80).reverse();
  return `<div class="grid">
    <div class="stats">
      <div class="stat ${c.needs ? 'hot' : ''}" data-k="needs"><b>${c.needs}</b><span>Needs you</span></div>
      <div class="stat" data-k="working"><b>${c.working.length}</b><span>Agents working</span></div>
      <div class="stat" data-k="queued"><b>${ST.tasks.filter(t => t.status === 'queued').length}</b><span>Tasks queued</span></div>
      <div class="stat" data-k="spent"><b>${money(ST.spentToday)}</b><span>Spent today${s.nightlyCapUsd ? ' of ' + money(s.nightlyCapUsd) + ' cap' : ''}</span></div>
    </div>
    <div class="grid cols">
      <div class="grid">
        <div class="card"><header><h2 class="grow">Needs you</h2><span class="count ${c.needs ? 'hot' : ''}">${c.needs}</span></header>
          ${needs.length ? needs.join('') : '<div class="empty"><b>All clear</b>Nothing is waiting on you.</div>'}</div>
        <div class="card"><header><h2 class="grow">What's happening</h2>${c.working.length ? '<span class="pill live"><span class="dot pulse"></span>live</span>' : ''}</header>
          ${events.length ? `<ul class="feed">${events.map(feedItem).join('')}</ul>` : '<div class="empty">Activity shows up here as agents work.</div>'}</div>
      </div>
      <div class="card"><header><h2 class="grow">Projects</h2><a class="btn small ghost" href="#projects">Manage</a></header>${ST.projects.map(projRow).join('')}</div>
    </div></div>`;
}

function projRow(p) {
  const open = ST.tasks.filter(t => t.projectId === p.id && ['queued', 'running', 'checking'].includes(t.status)).length;
  const pct = p.budgetUsd ? Math.min(100, 100 * (p.spentUsd || 0) / p.budgetUsd) : 0;
  const over = p.budgetUsd && (p.spentUsd || 0) >= p.budgetUsd;
  return `<div class="proj"><div class="row"><b class="grow">${esc(p.name)}</b>${p.paused ? '<span class="pill">Paused</span>' : over ? '<span class="pill bad">Budget used</span>' : open ? `<span class="pill live"><span class="dot"></span>${open} open</span>` : '<span class="pill">Idle</span>'}</div>
    <div class="bar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>
    <div class="row dim num" style="font-size:12.5px"><span class="grow">${money(p.spentUsd)} of ${money(p.budgetUsd)} budget</span>
    <button class="btn small ghost" data-act="pause" data-id="${p.id}">${p.paused ? 'Resume' : 'Pause'}</button><button class="btn small ghost" data-act="editProject" data-id="${p.id}">Edit</button></div></div>`;
}

function viewTeam() {
  setTop('Team', `${ws().agents.length} specialists. Each reads its vault chapters and its own lessons before every task.`, `<button class="btn primary" data-act="newTask">New task</button>`);
  return `<div class="team">${ws().agents.map(a => {
    const mine = ST.tasks.filter(t => t.agentId === a.id);
    const now = mine.filter(t => t.status === 'running' || t.status === 'checking');
    const done = mine.filter(t => t.status === 'done').length, q = mine.filter(t => t.status === 'queued').length;
    return `<div class="agent"><div class="row">${avatar(a, 'lg')}<div class="grow"><h3>${esc(a.name)}</h3><span class="dim" style="font-size:12.5px">${done} done · ${q} queued</span></div>
      ${now.length ? '<span class="pill live"><span class="dot pulse"></span>Working</span>' : '<span class="pill">Idle</span>'}</div>
      <p>${esc(a.role)}</p>
      <div class="row wrap">${(a.reads || []).map(r => `<span class="pill">${esc(r.replace(/^\d+-/, '').replace(/-/g, ' '))}</span>`).join('')}</div>
      <div class="now">${now.length ? now.map(t => `<div><b>${esc(t.title)}</b> <span class="dim">· ${esc(proj(t.projectId).name)}</span></div>`).join('') : '<span class="dim">Waiting for work</span>'}</div>
      <div class="brain"><label>Model<select data-act-change="agentModel" data-agent="${a.id}">${ST.models.map(mo => `<option value="${mo}" ${(ST.settings.agentModels[wsId + ':' + a.id] || '') === mo ? 'selected' : ''}>${mo ? MODEL_NAMES[mo] || mo : 'Default (' + (MODEL_NAMES[ST.settings.model] || ST.settings.model || 'Claude Code default') + ')'}</option>`).join('')}</select></label>
        ${a.writer ? `<label class="check" title="This agent's work is a written document, so the free Cloudflare model can try it first. When the free credits run out it switches to Claude."><input type="checkbox" data-act-change="agentFree" data-agent="${a.id}" ${ST.settings.agentFreeFirst[wsId + ':' + a.id] ? 'checked' : ''} ${ST.cfReady ? '' : 'disabled'}> Free Cloudflare credits first${ST.cfReady ? '' : ' (add the key in Settings)'}</label>` : ''}</div>
      <div><button class="btn small" data-act="newTask" data-agent="${a.id}">Give ${esc(a.name)} a task</button></div></div>`;
  }).join('')}</div>`;
}

const MODEL_NAMES = { 'claude-haiku-5-5': 'Haiku 5.5 (cheapest)', 'claude-sonnet-5-5': 'Sonnet 5.5 (strong coder)', 'claude-opus-5-5': 'Opus 5.5 (stronger)', 'claude-fable-5-2': 'Fable 5.2 (most capable, most expensive)' };
const STATUS = { queued: 'Queued', running: 'Working', checking: 'Running checks', review: 'In review', blocked: 'Needs you', done: 'Done', failed: 'Closed', stopped: 'Stopped' };
function taskCard(t) {
  const a = agent(t.agentId);
  const btn = (label, d, cls = '') => `<button class="btn small ${cls}" data-act="taskAct" data-do="${d}" data-id="${t.id}">${label}</button>`;
  const actions = t.status === 'running' || t.status === 'checking' ? btn('Stop', 'stop')
    : t.status === 'queued' ? btn('Cancel', 'cancel', 'ghost')
    : t.status === 'blocked' ? `<button class="btn small primary" data-act="reply" data-id="${t.id}">Reply</button>` + btn('Cancel', 'cancel', 'ghost')
    : t.status === 'review' ? `<a class="btn small" href="#review">Open review</a>`
    : t.status === 'failed' || t.status === 'stopped' ? btn('Run again', 'retry') : '';
  return `<div class="tcard"><div class="t">${esc(t.title)}</div>
    <div class="meta">${avatar(a)}<span>${esc(a.name)}</span><span>· ${esc(proj(t.projectId).name)}</span></div>
    <div class="meta"><span class="pill ${t.status === 'running' ? 'live' : t.status === 'blocked' ? 'demo' : ''}">${t.status === 'running' ? '<span class="dot pulse"></span>' : ''}${STATUS[t.status] || t.status}</span>
      ${t.attempts > 1 ? `<span>attempt ${t.attempts}</span>` : ''}${t.costUsd ? `<span class="num">${money(t.costUsd)}</span>` : ''}<span>${ago(t.updatedAt)}</span></div>
    ${t.status === 'blocked' && t.question ? `<div class="dim">${esc(t.question)}</div>` : ''}
    ${actions ? `<div class="row wrap">${actions}</div>` : ''}</div>`;
}
function viewTasks() {
  setTop('Tasks', 'Everything the team has been asked to do, and where each one stands.', `<button class="btn primary" data-act="newTask">New task</button>`);
  const by = (...s) => ST.tasks.filter(t => s.includes(t.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const cols = [['Queued', by('queued').reverse()], ['Working', by('running', 'checking')], ['Waiting on you', by('blocked', 'review')], ['Closed', by('done', 'failed', 'stopped').slice(0, 40)]];
  return `<div class="board">${cols.map(([name, list], i) => `<div class="col" data-k="${i}"><header><h2 class="grow">${name}</h2><span class="count">${list.length}</span></header>
    ${list.length ? list.map(taskCard).join('') : '<div class="empty">Empty</div>'}</div>`).join('')}</div>`;
}

const IMG = /\.(png|jpe?g|gif|webp|svg)$/i, VID = /\.(mp4|webm)$/i;
const fileUrl = (r, f) => `/api/file?project=${r.projectId}&path=${encodeURIComponent(f)}`;
function viewReview() {
  const tabs = [['pending', 'To review'], ['changes', 'Changes asked'], ['approved', 'Approved'], ['rejected', 'Rejected']];
  const n = (s) => ST.reviews.filter(r => r.status === s).length;
  setTop('Review', 'What the agents made for you. Approve it, ask for changes, or reject it. Your notes become lessons the agent reads next time.');
  const list = ST.reviews.filter(r => r.status === reviewTab).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return `<div class="tabs" role="tablist">${tabs.map(([id, l]) => `<button role="tab" aria-selected="${reviewTab === id}" data-act="rtab" data-id="${id}">${l} <span class="faint num">${n(id)}</span></button>`).join('')}</div>
    ${list.length ? `<div class="reviews">${list.map(r => {
      const a = agent(r.agentId), img = (r.files || []).find(f => IMG.test(f));
      return `<button class="rv" data-act="openReview" data-id="${r.id}"><div class="thumb">${img ? `<img src="${fileUrl(r, img)}" alt="" loading="lazy">` : `<pre>${esc((r.summary || '').slice(0, 420))}</pre>`}</div>
        <div class="info"><div class="row">${avatar(a)}<b class="grow">${esc(r.title)}</b></div><p>${esc(r.summary)}</p>
        <div class="row dim" style="font-size:12.5px"><span class="grow">${esc(a.name)} · ${esc(proj(r.projectId).name)}</span><span>${(r.files || []).length} file${(r.files || []).length === 1 ? '' : 's'} · ${ago(r.createdAt)}</span></div></div></button>`;
    }).join('')}</div>` : `<div class="card" style="margin-top:14px"><div class="empty"><b>${reviewTab === 'pending' ? 'All caught up' : 'Nothing here'}</b>${reviewTab === 'pending' ? 'Finished work lands here for your verdict.' : ''}</div></div>`}`;
}

function viewProjects() {
  setTop('Projects', 'Each project has a brief, a spending budget, and optional quality checks that must pass before work reaches you.', `<button class="btn primary" data-act="newProject">New project</button>`);
  const pitches = ST.pitches.filter(p => p.status === 'new');
  return `<div class="grid cols">
    <div class="card"><header><h2>Projects</h2></header>${ST.projects.length ? ST.projects.map(p => projRow(p) + `<div class="proj" style="padding-top:0"><div class="dim summary">${esc((p.brief || 'No brief yet.').slice(0, 400))}</div>
      ${(p.checks || []).length ? `<div class="row wrap">${p.checks.map(c => `<span class="pill mono">${esc(c)}</span>`).join('')}</div>` : ''}</div>`).join('') : '<div class="empty"><b>No projects yet</b>Create one to put the team to work.</div>'}</div>
    <div class="card"><header><h2 class="grow">Ideas</h2><span class="count">${pitches.length}</span></header>
      ${pitches.length ? pitches.map(p => `<div class="need"><div class="row">${avatar(agent(p.agentId))}<b class="grow">${p.kind === 'update' ? `<span class="pill">Update for ${esc(proj(p.projectId).name)}</span> ` : ''}${esc(p.title)}</b><span class="faint">${ago(p.createdAt)}</span></div><div class="summary dim">${esc(p.body)}</div>
        <div class="row"><button class="btn small primary" data-act="pitch" data-do="start" data-id="${p.id}">${p.kind === 'update' ? 'Give to the Lead' : 'Start this project'}</button><button class="btn small ghost" data-act="pitch" data-do="dismiss" data-id="${p.id}">Dismiss</button></div></div>`).join('')
      : `<div class="empty"><b>No pitches waiting</b>${ws().hasMarket ? 'Give Pulse a task like "Pitch three games from today\'s market data" and ideas will show up here.' : 'Agents can pitch new projects; they show up here.'}</div>`}</div></div>`;
}

function viewMarket() {
  setTop('Market', marketData ? `Live player counts from Roblox's public charts, fetched ${ago(new Date(marketData.fetchedAt).toISOString())} ago. 24h growth compares live players with a reading about a day earlier; it fills in once the app has been running at least 6 hours.`.replace('now ago', 'just now') : 'Live data from Roblox\'s public charts.',
    `<button class="btn" data-act="marketRefresh">Refresh</button>`);
  if (marketErr) return `<div class="card"><div class="empty"><b>Could not load the charts</b>${esc(marketErr)}</div></div>`;
  if (!marketData) { loadMarket(); return `<div class="card"><div class="empty">Loading charts…</div></div>`; }
  const sort = marketData.sorts.find(s => s.id === marketSort) || marketData.sorts[0];
  if (!sort) return `<div class="card"><div class="empty">Roblox returned no charts.</div></div>`;
  return `<div class="tabs" role="tablist">${marketData.sorts.map(s => `<button role="tab" aria-selected="${s.id === sort.id}" data-act="msort" data-id="${esc(s.id)}">${esc(s.name)}</button>`).join('')}</div>
    <div class="card" style="margin-top:14px"><div class="tablewrap"><table><thead><tr><th class="r">#</th><th>Game</th><th>Genre</th><th class="r">Playing now</th><th class="r">24h growth</th><th class="r">Age</th><th class="r">Visits</th><th class="r">Likes</th></tr></thead><tbody>
    ${sort.games.map(g => `<tr><td class="r faint">${g.rank}</td><td><a href="https://www.roblox.com/games/${g.placeId}" target="_blank" rel="noopener" style="color:inherit">${esc(g.name)}</a></td><td class="dim">${esc(g.genre)}</td>
      <td class="r">${g.players.toLocaleString()}</td><td class="r ${g.growthPct > 0 ? 'up' : g.growthPct < 0 ? 'down' : 'faint'}">${g.growthPct == null ? '–' : (g.growthPct > 0 ? '+' : '') + g.growthPct + '%'}</td><td class="r dim">${g.ageDays == null ? '–' : g.ageDays < 1 ? 'today' : g.ageDays + 'd'}</td><td class="r dim">${g.visits == null ? '–' : Intl.NumberFormat('en', { notation: 'compact' }).format(g.visits)}</td><td class="r dim">${g.likePct === null ? '–' : g.likePct + '%'}</td></tr>`).join('')}
    </tbody></table></div></div>`;
}
async function loadMarket(refresh) {
  try { marketData = await api('/api/market' + (refresh ? '?refresh=1' : '')); marketErr = ''; }
  catch (e) { marketErr = e.message; }
  if (route === 'market') render(true);
}

// The three things that must be true for agents to do real work, each with its fix.
let agentTest = null, testing = false;
function setupSteps() {
  const c = ST.claude || { found: ST.liveAvailable }, k = ST.keys.anthropic, win = /Win/.test(navigator.platform || navigator.userAgent);
  const cmd = win ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash';
  const step = (ok, title, body) => `<div class="step ${ok === true ? 'ok' : ok === false ? 'bad' : ''}"><i>${ok === true ? '&#10003;' : ok === false ? '!' : '&middot;'}</i><div><b>${title}</b><div class="dim">${body}</div></div></div>`;
  const signIn = agentTest ? (agentTest.ok ? true : agentTest.step === 'signin' ? false : null) : null;
  const demoCount = ST.tasks.filter(t => t.demo || t.ranInDemo || /^Demo task for /.test(t.title)).length + ST.reviews.filter(r => r.demo || /^Demo placeholder/.test(r.summary || '')).length;
  return `<div class="setup">
    <h3>Getting agents working</h3>
    ${step(!!c.found, '1. Claude Code is installed', c.found ? `Found ${esc(c.version || '')}${c.path ? ` at <span class="mono">${esc(c.path)}</span>` : ''}.`
      : `Not found. A Claude API key on its own is not enough: agents run through Claude Code. ${win ? 'Open PowerShell' : 'Open a terminal'} and run this, then press <b>Check again</b>:<div class="cmd"><input readonly id="installCmd" value="${esc(cmd)}"><button type="button" class="btn small" data-act="copyCmd">Copy</button></div>`)}
    ${step(signIn, '2. Claude Code can sign in', k.set ? 'Your saved API key is used (see Keys).' : 'Without a saved API key, agents use the Claude login on this computer: run <span class="mono">claude</span> once in a terminal and sign in.')}
    ${step(ST.mode === 'live' ? true : (c.found && ST.settings.mode === 'demo' ? false : null), '3. Mode is live', ST.mode === 'live' ? 'Agents do real work.' : ST.settings.mode === 'demo' ? 'Mode is set to "Always demo" below. Change it to "Live when Claude Code is available" and save.' : 'Turns live by itself once step 1 passes.')}
    ${agentTest ? `<div class="testres ${agentTest.ok ? 'ok' : 'bad'}">${agentTest.ok ? `Test passed: Claude answered "${esc(agentTest.reply)}" using ${esc(agentTest.via)}${agentTest.costUsd ? ` (cost $${agentTest.costUsd.toFixed(4)})` : ''}.` : `Test failed: ${esc(agentTest.message)}`}</div>` : ''}
    <div class="row wrap"><button type="button" class="btn small" data-act="checkAgents">Check again</button>
      <button type="button" class="btn small primary" data-act="testAgents" ${c.found && !testing ? '' : 'disabled'}>${testing ? 'Testing&hellip;' : 'Test agents'}</button>
      ${demoCount ? `<button type="button" class="btn small ghost" data-act="clearDemo">Clear demo work (${demoCount})</button>` : ''}</div>
  </div>`;
}
function viewSettings() {
  const s = ST.settings;
  setTop('Settings', 'How the agents run and how much they may spend.');
  if (!access) api('/api/access').then(a => { access = a; if (route === 'settings') render(true); }).catch(() => { access = { remote: true }; if (route === 'settings') render(true); });
  return `<div class="grid cols">
    <form class="card" data-form="settings"><header><h2>Agents</h2></header><div class="body grid">
      ${setupSteps()}
      <div class="row wrap"><span class="pill ${ST.mode === 'live' ? 'live' : 'demo'}"><span class="dot"></span>${ST.mode === 'live' ? 'Live' : 'Demo mode'}</span>
        <span class="dim">${ST.liveAvailable ? 'Claude Code is installed on this computer, so agents can do real work.' : 'Claude Code was not found on this computer, so tasks only produce labelled placeholders. Follow the checklist above.'}</span></div>
      <label>Mode<select name="mode"><option value="auto" ${s.mode === 'auto' ? 'selected' : ''}>Live when Claude Code is available</option><option value="demo" ${s.mode === 'demo' ? 'selected' : ''}>Always demo (no AI, no cost)</option></select></label>
      <div class="two"><label>Agents working at once<input name="maxParallel" type="number" min="1" max="8" value="${s.maxParallel}"></label>
      <label>Daily spending cap (USD)<input name="nightlyCapUsd" type="number" min="0" step="1" value="${s.nightlyCapUsd}"></label></div>
      <div class="two"><label class="check"><input type="hidden" name="chiefEnabled" value="off"><input type="checkbox" name="chiefEnabled" ${s.chiefEnabled !== false ? 'checked' : ''}> Chief holds a daily meeting and studies our games 90 minutes before it</label>
      <label>Meeting time (this PC's clock)<input name="meetingAt" type="time" value="${esc(s.meetingAt || '08:30')}"></label></div>
      <label>Default model for every agent (each agent can be given its own on the Team page)<select name="model">${ST.models.map(mo => `<option value="${mo}" ${s.model === mo ? 'selected' : ''}>${mo ? MODEL_NAMES[mo] : 'Whatever Claude Code is set to'}</option>`).join('')}${ST.models.includes(s.model) ? '' : `<option selected value="${esc(s.model)}">${esc(s.model)}</option>`}</select></label>
      <p class="dim" style="margin:0">Spending is what Claude Code reports per task. On a Claude subscription it is an equivalent estimate, not a charge. When a project or the daily cap runs out, agents stop until you raise it.</p>
      <div class="actions"><button class="btn primary">Save</button></div></div></form>
    <div class="grid">
    <div class="card"><header><h2>Keys</h2></header><div class="body grid">
      ${access && access.remote ? '<span class="dim">Keys can only be added or changed on the computer running the app, not from a phone.</span>' : `
      <span class="dim">Keys are saved on this computer only. They are never shown again, never sent to this page, and never uploaded.</span>
      <form class="grid" data-form="key" data-name="anthropic"><label>Claude API key ${ST.keys.anthropic.set ? `<span class="pill live">Saved ${esc(ST.keys.anthropic.hint)}</span>` : '<span class="pill">Not set: agents use the Claude login on this computer</span>'}
        <input name="value" type="password" autocomplete="off" placeholder="sk-ant-..."></label>
        <div class="actions"><button type="button" class="btn small ghost" data-act="keyRemove" data-name="anthropic" ${ST.keys.anthropic.set ? '' : 'disabled'}>Remove</button><button class="btn small primary">Save key</button></div></form>
      <hr class="sep">
      <form class="grid" data-form="cf"><b>Free Cloudflare credits</b>
        <span class="dim">Cloudflare gives a free allowance every day that resets at midnight UTC. Agents that write documents can use it first; when it runs out they switch to Claude automatically. It is a smaller model with no tools, so it cannot write game code. ${ST.cfReady ? (ST.cfUsedUp ? '<span class="pill demo">Used up for today</span>' : '<span class="pill live">Ready</span>') : '<span class="pill">Not set up</span>'}</span>
        <label>Cloudflare account ID<input name="cfAccountId" value="${esc(s.cfAccountId)}" autocomplete="off" placeholder="32 letters and numbers"></label>
        <label>Cloudflare API token (with Workers AI permission) ${ST.keys.cloudflare.set ? `<span class="pill live">Saved ${esc(ST.keys.cloudflare.hint)}</span>` : ''}<input name="value" type="password" autocomplete="off" placeholder="${ST.keys.cloudflare.set ? 'Leave empty to keep the saved token' : ''}"></label>
        <label>Model<input name="cfModel" value="${esc(s.cfModel)}"></label>
        <div class="actions"><button type="button" class="btn small ghost" data-act="keyRemove" data-name="cloudflare" ${ST.keys.cloudflare.set ? '' : 'disabled'}>Remove token</button><button type="button" class="btn small" data-act="cfTest" ${ST.cfReady ? '' : 'disabled'}>Test</button><button class="btn small primary">Save</button></div></form>`}
    </div></div>
    <form class="card" data-form="domain"><header><h2>Your web address</h2></header><div class="body grid">
      ${!access ? '<span class="dim">Checking&hellip;</span>' : access.remote ? `<span class="dim">You are connected${access.domain ? ' through ' + esc(access.domain) : ' remotely'}. The web address can only be changed on the computer running the app.</span>` : `
      <span class="dim">To open the app from anywhere at your own address (for example through a Cloudflare Tunnel), enter that address here. Visitors from it must use the private link below once; after that the browser remembers them.</span>
      <label>Address<input name="domain" id="domainInput" value="${esc(ST.settings.domain || '')}" placeholder="factory.enivel.co.za" autocomplete="off"></label>
      ${access.domainUrl ? `<span class="dim">Your private link. It contains your access key, so keep it to yourself:</span><input readonly value="${esc(access.domainUrl)}" onclick="this.select()">` : ''}
      <div class="actions"><button class="btn small primary">Save address</button></div>`}
    </div></form>
    <div class="card"><header><h2>Use it from your phone</h2></header><div class="body grid">
      ${!access ? '<span class="dim">Checking…</span>' : access.remote ? '<span class="dim">You are already connected remotely.</span>'
      : access.lan ? `<span class="dim">Phone access is on. With your phone on the same Wi-Fi, open one of these links (they contain your private access key, so do not share them):</span>${access.urls.map(u => `<input readonly value="${esc(u)}" onclick="this.select()">`).join('') || '<span class="dim">No network address found.</span>'}`
      : `<span class="dim">Phone access is off: the app only answers on this computer. To turn it on, close it and start it with <span class="mono">npm run phone</span>. This page will then show the link to open on your phone.</span>`}
    </div></div></div></div>`;
}

/* ---------- vault ---------- */
function md(text) {
  // One pass over the raw text: every captured piece is escaped on its own, so generated tags are never re-scanned.
  const TOKEN = /`([^`]+)`|\[\[([^\]|]+)(?:\|([^\]]*))?\]\]|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|(?<![\w*])\*([^*\s][^*]*)\*(?![\w*])/g;
  const inline = (s) => {
    let out = '', last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(s))) {
      out += esc(s.slice(last, m.index)); last = m.index + m[0].length;
      if (m[1] !== undefined) out += `<code>${esc(m[1])}</code>`;
      else if (m[2] !== undefined) out += `<button class="wl" data-act="wl" data-title="${esc(m[2].trim())}">${esc(m[3] || m[2])}</button>`;
      else if (m[4] !== undefined) out += `<a href="${esc(m[5])}" target="_blank" rel="noopener noreferrer">${esc(m[4])}</a>`;
      else if (m[6] !== undefined) out += `<b>${esc(m[6])}</b>`;
      else out += `<i>${esc(m[7])}</i>`;
    }
    return out + esc(s.slice(last));
  };
  const out = []; const lines = text.replace(/\r/g, '').split('\n'); let i = 0, list = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { closeList(); const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    if (/^\|.*\|\s*$/.test(l) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      closeList(); const row = (s) => s.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
      const head = row(l); i += 2; const rows = []; while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
      out.push(`<table><thead><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    let m;
    if ((m = /^(#{1,4})\s+(.*)/.exec(l))) { closeList(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
    else if ((m = /^>\s?(.*)/.exec(l))) { closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); }
    else if ((m = /^\s*[-*]\s+(.*)/.exec(l))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1].replace(/^\[( |x)\]\s*/, (a, b) => b === 'x' ? '☑ ' : '☐ '))}</li>`); }
    else if ((m = /^\s*\d+\.\s+(.*)/.exec(l))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if (!l.trim()) closeList();
    else { closeList(); out.push(`<p>${inline(l)}</p>`); }
    i++;
  }
  closeList(); return out.join('');
}
async function mountVault() {
  const v = $('#view');
  v.innerHTML = `<canvas id="galaxy" aria-label="Map of the brain. Drag to rotate, scroll to zoom, select a star to read it."></canvas>
    <div class="vault-hud" id="vhud"></div>
    <div class="vbar"><button class="vbtn" data-act="vreset">Core</button><button class="vbtn" data-act="vsearch">Search <kbd>/</kbd></button><button class="vbtn" data-act="vwatch" aria-pressed="false"><span class="vdot"></span>Watch agents</button><button class="vbtn" data-act="vstats">Pages</button><button class="vbtn" data-act="vrefresh">Refresh</button></div>
    <div class="vtools" role="toolbar" aria-label="Map controls"><button data-act="vzoom" data-id="0.8" aria-label="Zoom out">&minus;</button><button data-act="vzoom" data-id="1.25" aria-label="Zoom in">+</button><button data-act="vreset" aria-label="Back to the core">&#8634;</button><button data-act="vlinks" aria-label="Show or hide links" aria-pressed="true">&#8734;</button><button data-act="vpause" aria-label="Pause or play" aria-pressed="false">&#10074;&#10074;</button></div>
    <div id="vsearchbox" hidden><input id="vq" placeholder="Search pages and ideas" autocomplete="off"><div id="vresults"></div></div>
    <div id="vstatsbox" hidden></div><div id="vreader"></div>`;
  galaxy = Galaxy($('#galaxy'), { onSelect: (id, rule) => id ? showNote(id, rule) : closeNote(), onAgent: (id) => { villagePick = id; location.hash = '#village'; }, onFps: (f) => { const e = $('#vfps'); if (e) e.textContent = f + ' fps'; } });
  try { vaultGraph = await api('/api/vault?ws=' + wsId); } catch { vaultGraph = { nodes: [], edges: [], words: 0 }; }
  if (route !== 'vault' || !galaxy) return;
  galaxy.setData(vaultGraph);
  galaxy.setAgents(ws().agents.map(a => ({ id: a.id, name: a.name, color: a.color, reads: (a.reads || []).concat(a.skills && a.skills.length ? ['skills'] : []) })));
  const st = vaultStats();
  $('#vhud').innerHTML = vaultGraph.nodes.length ? `<div class="vkicker"><span class="vdot"></span>Brain <span class="faint" id="vfps"></span></div><h1>${esc(ws().name)}</h1>
    <p>The brain your agents read: <b>${st.pages}</b> pages and <b>${st.ideas.toLocaleString()}</b> ideas, ${st.words.toLocaleString()} words, with <b>${st.yours}</b> of your own lessons and notes.</p>`
    : `<h1>The brain is empty</h1><p>Add markdown notes under vault/${esc(wsId)}/ and they appear here.</p>`;
  if (openNote) showNote(openNote);
}
function vaultStats() {
  const g = vaultGraph, notes = g.nodes.filter(n => n.kind !== 'idea'), deg = new Map();
  for (const [a, b] of g.edges) for (const x of [a, b]) if (!x.includes('#')) deg.set(x, (deg.get(x) || 0) + 1);
  const groups = {}; for (const n of g.nodes) if (n.kind === 'idea') groups[n.chapter] = (groups[n.chapter] || 0) + 1;
  const name = (c) => (g.nodes.find(n => n.chapter === c) || {}).chapterName || c;
  return { pages: notes.length, ideas: g.ideas || 0, links: g.edges.length, words: g.words || 0, yours: notes.filter(n => n.yours).length,
    groups: Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([c, k]) => ({ id: c, name: name(c), n: k })),
    connected: notes.filter(n => !n.isIndex).map(n => ({ id: n.id, name: (n.chapterName || '') + ' › ' + n.title, n: deg.get(n.id) || 0 })).sort((a, b) => b.n - a.n).slice(0, 8) };
}
function vaultStatsPanel() {
  const st = vaultStats(), bars = (list, act) => { const max = Math.max(1, ...list.map(x => x.n)); return list.map(x => `<button class="vbar-row" data-act="${act}" data-id="${esc(x.id)}"><span class="grow">${esc(x.name)}</span><span class="num">${x.n}</span><i style="width:${(x.n / max * 100).toFixed(1)}%"></i></button>`).join(''); };
  return `<div class="vstats"><button class="vx" data-act="vstats" aria-label="Close">&times;</button>
    <div class="vtiles">${[['Pages', st.pages, `${st.words.toLocaleString()} words`, '#8b7bff'], ['Ideas', st.ideas.toLocaleString(), 'numbered rules on the pages', '#4ccb86'], ['Links', st.links.toLocaleString(), 'between pages and ideas', '#6aa9ff'], ['Yours', st.yours, 'lessons and notes from your reviews', '#ff8fd8']]
      .map(([l, n, d, c]) => `<div class="vtile" style="--c:${c}"><b>${n}</b><span>${l}</span><small>${d}</small></div>`).join('')}</div>
    <div class="vcols"><div class="vcol"><h3><span class="vdot" style="background:#4ccb86"></span>Ideas by group</h3><p class="faint">Click to fly there</p>${bars(st.groups, 'vfly')}</div>
    <div class="vcol"><h3><span class="vdot" style="background:#6aa9ff"></span>Most connected</h3><p class="faint">Links to other pages · click to open</p>${bars(st.connected, 'vopen')}</div></div></div>`;
}
function vaultSearch(q) {
  q = q.trim().toLowerCase(); const r = $('#vresults'); if (!r) return;
  if (!q) { r.innerHTML = ''; return; }
  const hits = galaxy.nodes().filter(n => n.title.toLowerCase().includes(q)).sort((a, b) => (a.kind === 'idea') - (b.kind === 'idea')).slice(0, 12);
  r.innerHTML = hits.length ? hits.map(n => `<button data-act="vhit" data-id="${esc(n.id)}"><span>${esc(n.title)}</span><small class="faint">${n.kind === 'idea' ? 'Idea · ' : ''}${esc(n.chapterName || '')}</small></button>`).join('') : '<div class="faint" style="padding:8px">Nothing found</div>';
}
async function showNote(id, rule) {
  openNote = id; galaxy && galaxy.select(rule ? id + '#' + rule : id);
  try {
    const { text } = await api(`/api/vault/note?ws=${wsId}&id=${encodeURIComponent(id)}`);
    if (route !== 'vault') return;
    $('#vreader').innerHTML = `<div class="reader"><button class="btn small close" data-act="closeNote">Close</button><div class="faint mono">${esc(id)}</div><div class="md">${md(text)}</div></div>`;
    if (rule) { // jump to the rule that was clicked on the map
      const h = [...document.querySelectorAll('.reader .md h2')].find(x => /^rules/i.test(x.textContent)), ol = h ? h.nextElementSibling : $('.reader .md ol');
      const li = ol && ol.tagName === 'OL' && ol.children[rule - 1];
      if (li) { li.classList.add('hl'); li.scrollIntoView({ block: 'center' }); }
    }
  } catch (e) { toast(e.message, true); }
}
function closeNote() { openNote = null; const r = $('#vreader'); if (r) r.innerHTML = ''; galaxy && galaxy.select(null); }

/* ---------- render ---------- */
const VIEWS = { meeting: viewMeeting, chat: viewChat, library: viewLibrary, games: viewGames, home: viewHome, team: viewTeam, tasks: viewTasks, review: viewReview, projects: viewProjects, market: viewMarket, settings: viewSettings };
function render(force) {
  if (!ST) return;
  renderShell();
  const v = $('#view');
  if (route === 'vault') {
    setTop('Brain', 'Everything the team knows. Agents read their part before each task; your review notes are added as lessons.');
    v.classList.add('flush');
    if (!galaxy) mountVault();
    return;
  }
  if (route === 'village') {
    setTop('Village', 'Every agent has a house. Working agents glow at their workbench; idle ones wander, and sleep after 8 pm. At meeting time the whole team gathers at the table in the square. Click a house.');
    v.classList.add('flush');
    if (!village) { v.innerHTML = '<canvas id="villageCanvas" width="960" height="540" aria-label="Pixel village of the team"></canvas><div id="vpanel"></div>'; v._html = null; village = Village($('#villageCanvas'), (id) => { villagePick = id; render(true); }); }
    const busy = {}; for (const t of ST.tasks) if (['running', 'checking'].includes(t.status)) busy[t.agentId] = t.title;
    village.set(ws().agents, busy, ST.tasks.some(t => t.meeting && ['queued', 'running', 'checking'].includes(t.status)));
    const a = villagePick && ws().agents.find(x => x.id === villagePick);
    $('#vpanel').innerHTML = a ? `<div class="row">${avatar(a)}<b class="grow">${esc(a.name)}</b><button class="btn small ghost" data-act="vclose">Close</button></div><p class="dim">${esc(a.role)}</p><p>${busy[a.id] ? 'Working on: <b>' + esc(busy[a.id]) + '</b>' : 'Free right now.'}</p><button class="btn small primary" data-act="newTask" data-agent="${a.id}">Give a task</button>` : '';
    $('#vpanel').hidden = !a;
    return;
  }
  if (village) { village.destroy(); village = null; v._html = null; }
  if (galaxy) { galaxy.destroy(); galaxy = null; v._html = null; }
  v.classList.remove('flush');
  const f = document.activeElement;
  if (!force && route === 'settings' && $('[data-form=settings]', v)) return; // never rebuild a form the owner may be editing
  if (!force && f && v.contains(f) && /INPUT|TEXTAREA|SELECT/.test(f.tagName)) { dirty = true; return; }
  const html = (VIEWS[route] || viewHome)();
  dirty = false;
  if (html === v._html && v._route === route) return; // nothing changed: keep focus, scroll and loaded images
  const y = v.scrollTop, feed = $('.feed', v), fy = feed ? feed.scrollTop : 0;
  v.innerHTML = html; v._html = html; v._route = route;
  v.scrollTop = y; const nf = $('.feed', v); if (nf) nf.scrollTop = fy;
}
function go() {
  const r = location.hash.slice(1) || 'home';
  route = VIEWS[r] || r === 'vault' || r === 'village' ? r : 'home';
  if (ST && route === 'market' && !ws().hasMarket) route = 'home';
  if (ST) { render(true); $('#view').scrollTop = 0; }
}

/* ---------- Lead chat ---------- */
function viewChat() {
  const lead = ws().agents.find(a => a.isLead) || ws().agents[0];
  const thinking = ST.tasks.some(t => t.chat && ['queued', 'running'].includes(t.status));
  setTop('Lead chat', 'Talk to the Lead. Send pictures too. It can answer, or hand work to the team.');
  const pic = (c, f) => `<a href="/api/file?project=${c.projectId}&path=${encodeURIComponent(f)}" target="_blank" rel="noopener"><img src="/api/file?project=${c.projectId}&path=${encodeURIComponent(f)}" alt="Picture you sent" loading="lazy"></a>`;
  return `<div class="chat card">
    <div class="msgs" id="msgs">${ST.chats.length ? ST.chats.map(c => `<div class="msg ${c.from}">${c.from === 'lead' ? avatar(lead) : ''}<div class="bubble"><div class="summary">${esc(c.text)}</div>${(c.images || []).map(f => pic(c, f)).join('')}<time>${ago(c.ts)}</time></div></div>`).join('')
      : `<div class="empty"><b>Say hi to the Lead</b>Ask for a plan, an idea check, or drop a screenshot of something you like.</div>`}
      ${thinking ? `<div class="msg lead">${avatar(lead)}<div class="bubble dim">Thinking&hellip;</div></div>` : ''}</div>
    <form data-form="chat" class="composer">
      <div class="pics">${pendingPics.map((p, i) => `<span><img src="${p}" alt="Picture to send"><button type="button" class="btn small ghost" data-act="unpic" data-id="${i}" aria-label="Remove picture">×</button></span>`).join('')}</div>
      <div class="row"><label class="btn small" title="Add pictures">+ Picture<input type="file" accept="image/*" multiple hidden id="picInput"></label>
        <textarea name="text" id="chatText" rows="2" placeholder="Message the Lead, or press Talk and say it (you can also paste or drop pictures here)"></textarea><button type="button" class="btn mic" id="micBtn" data-act="mic" aria-pressed="false" title="Talk instead of typing">🎤 Talk</button><button class="btn primary">Send</button></div>
    </form></div>`;
}
function addPics(files) {
  [...files].filter(f => f.type.startsWith('image/')).slice(0, 6 - pendingPics.length).forEach(f => {
    if (f.size > 10e6) return toast('Pictures must be under 10 MB', true);
    const r = new FileReader(); r.onload = () => { pendingPics.push(r.result); render(true); }; r.readAsDataURL(f);
  });
}

/* ---------- Meetings: the Chief's daily meeting with the whole team ---------- */
let meetingPick = null;
function viewMeeting() {
  const list = (ST.meetings || []).slice().reverse(), on = ST.tasks.find(t => t.meeting && ['queued', 'running', 'checking'].includes(t.status));
  const m = list.find(x => x.id === meetingPick) || list[0], s = ST.settings;
  setTop('Meetings', `The Chief runs a meeting with the whole team every day at ${esc(s.meetingAt || '08:30')}${s.chiefEnabled === false ? ' (switched off in Settings)' : ''}. It reads the market and every game, answers the team's questions and proposes today's work. Nothing starts until you approve it.`,
    `<button class="btn primary" data-act="meetNow" ${on ? 'disabled' : ''}>${on ? 'Meeting in progress&hellip;' : 'Start a meeting now'}</button>`);
  if (!m) return `${on ? '<div class="card meet-live"><div class="body"><b>The meeting is on.</b> The team is gathering in the village square. The minutes appear here when the Chief is done.</div></div>' : ''}
    <div class="card"><div class="empty"><b>No meetings yet</b>The first one runs at ${esc(s.meetingAt || '08:30')} once agents are live, or press <b>Start a meeting now</b>. Each meeting costs one Chief run (usually a few cents).</div></div>`;
  const pend = m.actions.filter(a => a.state === 'proposed').length;
  const li = (arr) => arr.length ? `<ul class="meet-list">${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="dim">Nothing.</p>';
  return `${on ? '<div class="card meet-live"><div class="body"><b>A new meeting is on.</b> The team is in the village square; new minutes appear here soon.</div></div>' : ''}
  <div class="meet-head card"><div class="body"><div class="row wrap"><div class="grow"><div class="faint">${esc(m.day)} · ${ago(m.ts)} ago</div><h2>Morning meeting</h2></div>
    ${list.length > 1 ? `<label class="dim">Earlier meetings <select data-act-change="meetPick">${list.map(x => `<option value="${x.id}" ${x.id === m.id ? 'selected' : ''}>${esc(x.day)}</option>`).join('')}</select></label>` : ''}</div>
    <p class="meet-sum">${esc(m.summary)}</p>
    <div class="meet-circle">${[agent('chief'), ...m.standups.map(x => agent(x.agent))].slice(0, 16).map((a, i) => `<span style="--i:${i}" title="${esc(a.name)}">${avatar(a)}</span>`).join('')}</div></div></div>
  <div class="meet-grid">
    <div class="card"><header><h2>Action items</h2>${pend ? `<button class="btn small primary" data-act="meetAct" data-id="${m.id}" data-i="all">Approve all ${pend}</button>` : ''}</header><div class="body">
      ${m.actions.length ? m.actions.map((a, i) => `<div class="meet-act ${a.state}"><div class="row">${avatar(agent(a.agent))}<div class="grow"><b>${esc(a.title)}</b><div class="dim">${esc(agent(a.agent).name)}${a.game ? ' · ' + esc(a.game) : ' · studio'}</div></div>
        ${a.state === 'proposed' ? `<button class="btn small primary" data-act="meetAct" data-id="${m.id}" data-i="${i}">Approve</button><button class="btn small ghost" data-act="meetAct" data-do="drop" data-id="${m.id}" data-i="${i}">Drop</button>` : `<span class="pill">${a.state === 'started' ? 'Started' : 'Dropped'}</span>`}</div>
        <p class="dim">${esc(a.detail)}</p></div>`).join('') : '<p class="dim">No work proposed.</p>'}</div></div>
    <div class="card"><header><h2>Market</h2></header><div class="body">${li(m.market)}</div></div>
    <div class="card"><header><h2>Our games</h2></header><div class="body">${m.games.length ? m.games.map(g => `<div class="meet-game"><b>${esc(g.name)}</b><div class="dim">${esc(g.status)}</div><div>Today: ${esc(g.today)}</div></div>`).join('') : '<p class="dim">No games in progress.</p>'}</div></div>
    <div class="card"><header><h2>Decisions</h2></header><div class="body">${li(m.decisions)}${m.ideas.length ? `<h3>New game ideas</h3>${li(m.ideas)}<a class="btn small" href="#projects">See them in Ideas</a>` : ''}</div></div>
  </div>
  <div class="card"><header><h2>Stand-up</h2><span class="count">${m.standups.length}</span></header><div class="meet-standups">${m.standups.map(x => `<div class="meet-su"><div class="row">${avatar(agent(x.agent))}<b>${esc(agent(x.agent).name)}</b></div>
    <div><span class="faint">Did</span> ${esc(x.did || '-')}</div><div><span class="faint">Next</span> ${esc(x.next || '-')}</div>${x.blocker ? `<div class="meet-block"><span class="faint">Stuck</span> ${esc(x.blocker)}</div>` : ''}</div>`).join('')}</div></div>`;
}

/* ---------- Library: drop files and folders, they sort themselves ---------- */
function viewLibrary() {
  setTop('Library', 'Drop files or whole folders. Pictures, models, sounds and scripts go to the library for agents to reuse; notes go to the Brain, and the Librarian files them into the right chapter.');
  if (!libList) api('/api/library').then(l => { libList = l; if (route === 'library') render(true); }).catch(() => { libList = []; });
  if (!starters) api('/api/starters').then(l => { starters = l; if (route === 'library') render(true); }).catch(() => { starters = []; });
  const starterCard = starters && starters.length ? `<div class="card libgroup"><header><h2 class="grow">Starter games</h2><span class="count">${starters.length}</span></header><div class="body dim">Whole playable games from your RoAutomation folder. Pick one and the Lead turns it into a new game with your own theme.</div><div class="starters">${starters.map(s =>
    `<div class="starter"><b>${esc(s.name)}</b><span class="pill">${esc(s.genre)}</span><div class="dim">${esc(s.line)}</div><button class="btn small primary" data-act="useStarter" data-id="${esc(s.id)}">Start a game from this</button></div>`).join('')}</div></div>` : '';
  const groups = {}; for (const f of libList || []) (groups[f.split('/')[0]] = groups[f.split('/')[0]] || []).push(f);
  const names = { images: 'Pictures', models: 'Models', audio: 'Sounds', scripts: 'Scripts', other: 'Other files' };
  return `<div class="drop card" id="dropZone" tabindex="0"><b>Drop files or folders here</b><span class="dim">or</span>
      <div class="row wrap" style="justify-content:center"><label class="btn">Choose files<input type="file" multiple hidden id="libFiles"></label><label class="btn">Choose a folder<input type="file" webkitdirectory multiple hidden id="libFolder"></label></div></div>
    ${myAssetsCard()}${starterCard}${shelfCard()}${!libList ? '<div class="empty">Loading&hellip;</div>' : !libList.length ? '<div class="card"><div class="empty"><b>Nothing here yet</b>Drop your template packs, pictures and models above.</div></div>'
      : Object.keys(groups).map(g => `<div class="card libgroup"><header><h2 class="grow">${names[g] || esc(g)}</h2><span class="count">${groups[g].length}</span></header><div class="libitems">${groups[g].slice(0, 300).map(f =>
        g === 'images' ? `<a class="libimg" href="/api/library/file?path=${encodeURIComponent(f)}" target="_blank" rel="noopener" title="${esc(f)}"><img src="/api/library/file?path=${encodeURIComponent(f)}" alt="${esc(f.split('/').pop())}" loading="lazy"></a>` : `<span class="pill mono" title="${esc(f)}">${esc(f.split('/').slice(1).join('/'))}</span>`).join('')}</div></div>`).join('')}`;
}
// The Asset shelf: RoAutomation's catalog on this PC, searchable, with a button that hands an asset to the Librarian.
const SHELF_STATUS = { roblox: ['Ready: Roblox id', 'good'], here: ['Ready: on this PC', 'good'], free: ['Free source', 'info'], fetch: ['Fetch in RoAutomation', 'warn'] };
function shelfLoad(more) {
  if (shelf.busy) return; shelf.busy = true;
  const off = more ? shelf.off + 48 : 0;
  api(`/api/assets?q=${encodeURIComponent(shelf.q)}&kind=${encodeURIComponent(shelf.kind)}&status=${shelf.status}&off=${off}`).then(d => {
    shelf.off = off; shelf.data = more && shelf.data ? Object.assign(d, { items: shelf.data.items.concat(d.items) }) : d;
    const g = $('#shelfGrid'); if (g) g.innerHTML = shelfGrid();
  }).catch(e => toast(e.message, true)).finally(() => { shelf.busy = false; });
}
function shelfGrid() {
  const d = shelf.data; if (!d) return '<div class="empty">Loading&hellip;</div>';
  if (!d.total) return '<div class="empty">No assets match.</div>';
  return `<div class="dim shelf-count">${d.total.toLocaleString()} match${d.total === 1 ? 'es' : ''}</div><div class="shelf">${d.items.map(a => { const [lab, k] = SHELF_STATUS[a.status] || ['', '']; return `<div class="asset" title="${esc(a.summary)}">
    <div class="asset-pic">${a.preview ? `<img src="/api/assets/preview?id=${encodeURIComponent(a.id)}" alt="" loading="lazy">` : `<span>${esc(a.kind)}</span>`}</div>
    <b>${esc(a.name)}</b><span class="dim">${esc(a.kind)}${a.pack ? ' · ' + esc(a.pack) : ''}</span><span class="tag ${k}">${lab}</span>
    <button class="btn small" data-act="useAsset" data-id="${esc(a.id)}">Use in a game</button></div>`; }).join('')}</div>
    ${d.items.length < d.total ? '<div class="row" style="justify-content:center;padding:12px"><button class="btn small" data-act="shelfMore">Show more</button></div>' : ''}`;
}
function shelfCard() {
  if (!shelf.data && !shelf.busy) setTimeout(() => shelfLoad(false));
  if (shelf.data && !shelf.data.kinds.length) return '';
  const kinds = shelf.data ? shelf.data.kinds : [];
  return `<div class="card libgroup" id="shelfCard"><header><h2 class="grow">Asset shelf</h2><span class="pill">from your RoAutomation catalog</span></header>
    <div class="body dim">Every asset in your RoAutomation catalog, searchable inside Roblox Game Factory. <b>Ready</b> ones the team can use right away. <b>Free source</b> ones come from their free original site. <b>Fetch in RoAutomation</b> ones you fetch once in the RoAutomation app, then the team can use them.</div>
    <div class="row wrap shelf-bar"><input id="aq" type="search" placeholder="Search: christmas egg, penguin, shop icon…" value="${esc(shelf.q)}">
      <select data-act-change="shelfKind"><option value="">All kinds</option>${kinds.map(k => `<option ${k === shelf.kind ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>
      <select data-act-change="shelfStatus"><option value="">Any status</option>${Object.entries(SHELF_STATUS).map(([k, [l]]) => `<option value="${k}" ${k === shelf.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div id="shelfGrid">${shelfGrid()}</div></div>`;
}
// Voice typing for the Lead chat: the browser's own speech recognition (Chrome and Edge), words land in the message box.
function micUI(on) { const b = $('#micBtn'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '■ Stop' : '🎤 Talk'; } }
function micToggle() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Voice typing needs Chrome or Edge', true);
  if (rec) return rec.stop();
  const ta = $('#chatText'); if (!ta) return;
  ta.focus(); recBase = ta.value.trim() ? ta.value.trim() + ' ' : '';
  rec = new SR(); rec.lang = navigator.language || 'en-US'; rec.continuous = true; rec.interimResults = true;
  rec.onresult = (e) => {
    let live = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) recBase += t.trim() + ' '; else live += t; }
    const box = $('#chatText'); if (box) box.value = recBase + live;
  };
  rec.onerror = (e) => toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Allow the microphone: click the lock icon left of the address bar, set Microphone to Allow, then press Talk again.' : e.error === 'no-speech' ? 'I did not hear anything. Press Talk and speak.' : 'Voice typing stopped (' + e.error + ')', true);
  rec.onend = () => { rec = null; micUI(false); };
  rec.start(); micUI(true);
}

// My assets: the owner's own collection, one card per asset, like a store: picture, looks badge, colour dots, style tags, 3D view.
const LOOK_HEX = { base: '', diamond: '#8fe3ff', emerald: '#37d67a', gold: '#ffc93c', ruby: '#ff3b5c', rainbow: '#c77dff', shiny: '#f2f2f2', silver: '#c9d1d9', dark: '#555', void: '#6a4cff', golden: '#ffc93c' };
const NAMED_HEX = { blue: '#5aa9ff', black: '#2b2b2b', grey: '#9aa3ad', gray: '#9aa3ad', white: '#f1f1f1', green: '#4ccb6b', red: '#e5484d', orange: '#ff9a3c', brown: '#9a6a44', yellow: '#ffd23c', pink: '#ff7ab6', purple: '#a06bff', teal: '#2ec4b6', cyan: '#5fe1ff', gold: '#ffc93c' };
const KIND_NAME = { model: '3D model', animated: 'Animated model', image: 'Picture', sound: 'Sound', vfx: 'Effect', kit: 'Kit', template: 'Template', animation: 'Animation', store: 'Store item', other: 'File' };
const lookDots = (a) => { const v = a.variants || []; if (!v.length) return (a.colours || []).slice(0, 5).map(c => `<i style="background:${NAMED_HEX[c] || '#888'}"></i>`).join('');
  return v.map(x => `<i title="${esc(x.label)}" style="background:${LOOK_HEX[String(x.label).toLowerCase()] || NAMED_HEX[(a.colours || [])[0]] || '#9aa3ad'}"></i>`).join(''); };
const mineFile = (a, f) => `/api/myassets/file?id=${encodeURIComponent(a.id)}&f=${encodeURIComponent(f)}`;
function mineGrid() {
  if (!mine) return '<div class="empty">Loading&hellip;</div>';
  const t = mineQ.toLowerCase().split(/\s+/).filter(Boolean);
  const list = mine.filter(a => (!mineKind || a.kind === mineKind) && t.every(w => [a.name, a.pack, a.category, ...(a.tags || []), ...(a.look || [])].join(' ').toLowerCase().includes(w)));
  if (!mine.length) return '<div class="empty"><b>No assets yet</b>Drop a fetched asset folder in the box above. Each folder becomes one card.</div>';
  if (!list.length) return '<div class="empty">Nothing matches.</div>';
  return `<div class="store">${list.map(a => `<button class="scard" data-act="mineOpen" data-id="${esc(a.id)}">
    ${(a.variants || []).length > 1 ? `<span class="looks">◈ ${a.variants.length} looks</span>` : a.model3d ? '<span class="looks">3D</span>' : ''}
    <span class="scard-pic">${a.preview ? `<img src="${mineFile(a, a.preview)}" alt="" loading="lazy">` : `<span class="faint">${esc(KIND_NAME[a.kind] || a.kind)}</span>`}</span>
    <span class="dots">${lookDots(a)}</span>
    <b>${esc(a.name)}</b>
    <span class="scard-meta"><span class="dim">${esc(KIND_NAME[a.kind] || a.kind)}</span>${(a.look || []).slice(0, 2).map(l => `<span class="style s-${esc(l)}">${esc(l[0].toUpperCase() + l.slice(1))}</span>`).join('')}</span>
  </button>`).join('')}</div>`;
}
function myAssetsCard() {
  if (!mine) api('/api/myassets').then(l => { mine = l; const g = $('#mineGrid'); if (g) { g.innerHTML = mineGrid(); } if (route === 'library') render(true); }).catch(() => { mine = []; });
  const kinds = [...new Set((mine || []).map(a => a.kind))];
  return `<div class="card libgroup" id="mineCard"><header><h2 class="grow">My assets</h2><span class="count">${mine ? mine.length : '…'}</span></header>
    <div class="drop mini" id="assetDrop" tabindex="0"><b>Drop asset folders here</b><span class="dim">One folder = one asset (its models, looks, picture and 3D file). RoAutomation assets get their name, looks and colours filled in automatically.</span>
      <div class="row wrap" style="justify-content:center"><label class="btn small">Choose a folder<input type="file" webkitdirectory multiple hidden id="mineFolder"></label><label class="btn small">Choose files<input type="file" multiple hidden id="mineFiles"></label></div></div>
    <div class="row wrap shelf-bar"><input id="mq" type="search" placeholder="Search my assets: egg, penguin, christmas…" value="${esc(mineQ)}">
      <select data-act-change="mineKind"><option value="">All kinds</option>${kinds.map(k => `<option value="${esc(k)}" ${k === mineKind ? 'selected' : ''}>${esc(KIND_NAME[k] || k)}</option>`).join('')}</select></div>
    <div id="mineGrid">${mineGrid()}</div></div>`;
}
function load3d() { if (window.__mv) return; window.__mv = 1; const s = document.createElement('script'); s.type = 'module'; s.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js'; document.head.appendChild(s); }
function mineOpen(id) {
  const a = (mine || []).find(x => x.id === id); if (!a) return;
  if (a.model3d) load3d();
  const view = a.model3d ? `<model-viewer src="${mineFile(a, a.model3d)}" ${a.preview ? `poster="${mineFile(a, a.preview)}"` : ''} camera-controls auto-rotate shadow-intensity="1" exposure="1.1" alt="${esc(a.name)} in 3D"></model-viewer>`
    : a.preview ? `<img src="${mineFile(a, a.preview)}" alt="${esc(a.name)}">` : `<span class="faint">No picture or 3D file in this asset</span>`;
  dialog(`<form method="dialog" class="asset-dlg"><h2>${esc(a.name)}</h2>
    <div class="viewer">${view}</div>
    ${a.model3d ? '<p class="dim small">Drag to spin, scroll to zoom.</p>' : '<p class="dim small">No 3D file (.glb) in this asset, so you see its picture. Add the .glb to the folder to spin it in 3D.</p>'}
    ${(a.variants || []).length ? `<div class="looklist">${a.variants.map(v => `<span class="pill"><i class="dot" style="background:${LOOK_HEX[String(v.label).toLowerCase()] || NAMED_HEX[(a.colours || [])[0]] || '#9aa3ad'}"></i>${esc(v.label)}</span>`).join('')}</div>` : ''}
    <p>${esc(a.summary || '')}</p>
    <p class="dim small">${esc(KIND_NAME[a.kind] || a.kind)}${a.pack ? ' · ' + esc(a.pack) : ''} · ${a.files.length} file${a.files.length === 1 ? '' : 's'}${a.licence ? ' · ' + esc(a.licence) : ''}</p>
    <div class="actions"><button type="button" class="btn bad small" data-act="mineDelete" data-id="${esc(a.id)}">Remove</button><span class="grow"></span><button type="button" class="btn" onclick="dlg.close()">Close</button><button type="button" class="btn primary" data-act="useAsset" data-id="${esc(a.id)}">Use in a game</button></div></form>`);
}
async function importMine(list) {
  if (!list.length) return;
  toast(`Adding ${list.length} file${list.length === 1 ? '' : 's'}…`);
  const read = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
  const ids = new Set(); let batch = [], size = 0;
  const flush = async () => { if (!batch.length) return; const r = await api('/api/myassets/import', { files: batch }); r.added.forEach(i => ids.add(i)); batch = []; size = 0; };
  for (const { file, path } of list) {
    if (file.size > 50e6) { toast(`${file.name} is over 50 MB, skipped`, true); continue; }
    if (size + file.size > 30e6) await flush();
    batch.push({ path, data: await read(file) }); size += file.size;
  }
  await flush();
  mine = await api('/api/myassets'); render(true);
  toast(`${ids.size} asset${ids.size === 1 ? '' : 's'} added to My assets`);
}
async function importFiles(list) { // list: [{ file, path }]
  if (!list.length) return;
  toast(`Importing ${list.length} file${list.length === 1 ? '' : 's'}…`);
  const read = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
  const total = { images: 0, models: 0, audio: 0, scripts: 0, notes: 0, other: 0 };
  let batch = [], size = 0;
  const flush = async () => { if (!batch.length) return; const r = await api('/api/import', { ws: wsId, files: batch }); for (const k in r) total[k] += r[k]; batch = []; size = 0; };
  for (const { file, path } of list) {
    if (file.size > 50e6) { toast(`${file.name} is over 50 MB, skipped`, true); continue; }
    if (size + file.size > 30e6) await flush();
    batch.push({ path, data: await read(file) }); size += file.size;
  }
  await flush();
  libList = null; await load(); render(true);
  toast(Object.entries(total).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ') + ' imported' + (total.notes ? '. The Librarian will file the notes.' : ''));
}
async function droppedFiles(dt) { // walks dropped folders
  const out = [], walk = (entry, pre) => new Promise(done => {
    if (entry.isFile) entry.file(f => { out.push({ file: f, path: pre + f.name }); done(); }, done);
    else { const rd = entry.createReader(), all = []; const next = () => rd.readEntries(es => { if (!es.length) Promise.all(all.map(e => walk(e, pre + entry.name + '/'))).then(done); else { all.push(...es); next(); } }, done); next(); }
  });
  const entries = [...dt.items].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (entries.length) await Promise.all(entries.map(e => walk(e, '')));
  else for (const f of dt.files) out.push({ file: f, path: f.name });
  return out;
}

/* ---------- My games ---------- */
function spark(h) {
  if (!h || h.length < 2) return '<span class="faint">Graph appears after a few readings</span>';
  const max = Math.max(...h.map(p => p[1]), 1), t0 = h[0][0], span = (h[h.length - 1][0] - t0) || 1;
  const pts = h.map(([t, v]) => `${(t - t0) / span * 300},${60 - v / max * 56}`).join(' ');
  return `<svg class="spark" viewBox="0 0 300 62" preserveAspectRatio="none" role="img" aria-label="Players over the last week"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
function viewGames() {
  setTop('My games', 'Your published games with live stats from Roblox, refreshed every 30 minutes. Robux is typed by you: Roblox only shows earnings in the Creator Dashboard.');
  const n = (v) => v == null ? '–' : Number(v).toLocaleString();
  return `<form class="card" data-form="addGame"><div class="body row wrap"><input name="link" placeholder="Paste a game link, e.g. https://www.roblox.com/games/123456/My-Game" required style="flex:1;min-width:220px"><button class="btn primary">Add game</button></div></form>
    ${ST.games.length ? `<div class="games">${ST.games.map(g => { const votes = (g.up || 0) + (g.down || 0); return `<div class="card game">
      <header><h2 class="grow"><a href="https://www.roblox.com/games/${g.placeId}" target="_blank" rel="noopener">${esc(g.name)}</a></h2><button class="btn small ghost" data-act="gameRemove" data-id="${g.id}">Remove</button></header>
      <div class="body grid">
        <div class="gstats"><div><b>${n(g.playing)}</b><span>playing now</span></div><div><b>${n(g.visits)}</b><span>visits</span></div><div><b>${n(g.favourites)}</b><span>favourites</span></div><div><b>${votes ? Math.round(100 * g.up / votes) + '%' : '–'}</b><span>likes</span></div></div>
        <div class="sparkwrap">${spark(g.history)}</div>
        <div class="two"><label>Robux earned (from your Creator Dashboard)<input type="number" min="0" value="${g.robux ?? ''}" data-act-change="gameRobux" data-id="${g.id}" placeholder="Type it in"></label>
          <label>Project<select data-act-change="gameProject" data-id="${g.id}"><option value="">Not linked</option>${ST.projects.filter(p => !p.desk).map(p => `<option value="${p.id}" ${g.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
        <span class="faint">Made ${g.created ? new Date(g.created).toLocaleDateString() : '–'} · last updated ${g.updated ? ago(g.updated) + ' ago' : '–'} · checked ${g.checkedAt ? ago(g.checkedAt) + ' ago' : 'not yet'}</span>
      </div></div>`; }).join('')}</div>` : '<div class="card"><div class="empty"><b>No games yet</b>Paste the link of a game you published to start tracking it.</div></div>'}`;
}

/* ---------- dialogs ---------- */
const dlg = $('#dlg');
function dialog(html, onSubmit) {
  dlg.innerHTML = html;
  const form = $('form', dlg);
  let busy = false;
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    const d = Object.fromEntries(new FormData(form)), buttons = [...form.querySelectorAll('button')];
    buttons.forEach(b => b.disabled = true);
    let err = $('.formerr', form); if (err) err.remove();
    try { if (await onSubmit(d, e.submitter) !== false) dlg.close(); }
    catch (ex) { // errors are shown inside the dialog, where the owner is looking
      err = document.createElement('p'); err.className = 'formerr'; err.setAttribute('role', 'alert'); err.textContent = ex.message;
      ($('.actions', form) || form.lastElementChild).before(err);
    } finally { busy = false; buttons.forEach(b => b.disabled = false); }
  };
  if (!dlg.open) dlg.showModal();
  const h = $('h2', dlg); if (h) { h.tabIndex = -1; h.id = 'dlgTitle'; dlg.setAttribute('aria-labelledby', 'dlgTitle'); h.focus(); }
}
let downOnBackdrop = false;
dlg.addEventListener('pointerdown', e => { downOnBackdrop = e.target === dlg; });
dlg.addEventListener('click', e => { if ((e.target === dlg && downOnBackdrop) || e.target.dataset.close !== undefined) dlg.close(); });

function newProject() {
  const rb = wsId === 'roblox';
  dialog(`<form><h2>New project</h2>
    <label>Name<input name="name" required maxlength="80" placeholder="${rb ? 'Lava Mountain Climb' : 'Spring launch campaign'}"></label>
    <label>Brief: what is it, who is it for, and what does a good first version look like?<textarea name="brief" rows="6" required></textarea></label>
    <div class="two"><label>Budget (USD)<input name="budgetUsd" type="number" min="1" step="1" value="10" required></label>
    <label>Quality checks, one command per line (optional)<textarea name="checks" rows="2" placeholder="${rb ? 'rojo build -o build.rbxlx' : ''}" style="min-height:58px" class="mono"></textarea></label></div>
    <p class="dim" style="margin:0">The Lead starts planning as soon as you create it. Checks run in the project folder after every task; work that fails goes back to the agent instead of to you.</p>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Create and start</button></div></form>`,
    async (d) => { await api('/api/projects', { workspace: wsId, name: d.name, brief: d.brief, budgetUsd: d.budgetUsd, checks: d.checks.split('\n').map(s => s.trim()).filter(Boolean) }); toast('Project created. The Lead is planning.'); });
}
function editProject(id) {
  const p = proj(id);
  dialog(`<form><h2>${esc(p.name)}</h2>
    <label>Brief<textarea name="brief" rows="7">${esc(p.brief)}</textarea></label>
    <div class="two"><label>Budget (USD), ${money(p.spentUsd)} used so far<input name="budgetUsd" type="number" min="0" step="1" value="${p.budgetUsd}"></label>
    <label>Quality checks, one command per line<textarea name="checks" rows="2" class="mono" style="min-height:58px">${esc((p.checks || []).join('\n'))}</textarea></label></div>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Save</button></div></form>`,
    async (d) => { await api('/api/projects/' + id, { brief: d.brief, budgetUsd: d.budgetUsd, checks: d.checks.split('\n').map(s => s.trim()).filter(Boolean) }); toast('Saved'); });
}
function newTask(agentId) {
  if (!ST.projects.length) return newProject();
  dialog(`<form><h2>New task</h2>
    <div class="two"><label>Project<select name="projectId">${ST.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
    <label>Agent<select name="agentId">${ws().agents.map(a => `<option value="${a.id}" ${a.id === agentId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label></div>
    <label>What should they do?<input name="title" required maxlength="160"></label>
    <label>Details (optional)<textarea name="detail" rows="5"></textarea></label>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Add to queue</button></div></form>`,
    async (d) => { await api('/api/tasks', d); toast('Task queued'); });
}
function reply(id) {
  const t = ST.tasks.find(x => x.id === id); if (!t) return;
  dialog(`<form><h2>${esc(t.title)}</h2><div class="summary">${esc(t.question || '')}</div>
    <label>Your answer. The agent restarts the task with it.<textarea name="note" rows="4" required></textarea></label>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Send and restart</button></div></form>`,
    async (d) => { await api(`/api/tasks/${id}/action`, { action: 'reply', note: d.note }); toast('Sent'); });
}
let opening = false;
async function openReview(id) {
  if (opening) return;
  opening = true;
  try { await openReviewNow(id); } finally { opening = false; }
}
async function openReviewNow(id) {
  const r = ST.reviews.find(x => x.id === id); if (!r) return;
  const a = agent(r.agentId), pending = r.status === 'pending';
  const previews = await Promise.all((r.files || []).map(async f => {
    const u = fileUrl(r, f), name = `<div class="fname">${esc(f)}</div>`;
    if (IMG.test(f)) return `<div class="preview">${name}<img src="${u}" alt="${esc(f)}"></div>`;
    if (VID.test(f)) return `<div class="preview">${name}<video src="${u}" controls></video></div>`;
    const t = await fetch(u).then(x => x.ok ? x.text() : 'This file could not be opened.').catch(() => 'This file could not be opened.');
    return `<div class="preview">${name}<pre>${esc(t.slice(0, 30000))}${t.length > 30000 ? '\n… (cut for length)' : ''}</pre></div>`;
  }));
  dialog(`<form><div class="row">${avatar(a, 'lg')}<div class="grow"><h2>${esc(r.title)}</h2><span class="dim">${esc(a.name)} · ${esc(proj(r.projectId).name)} · ${ago(r.createdAt)}</span></div></div>
    <div class="summary">${esc(r.summary)}</div>${previews.join('')}
    ${pending ? `<label>Note for the agent (required to ask for changes or reject; saved as a lesson)<textarea name="note" rows="3"></textarea></label>
    <div class="actions"><button class="btn bad" value="reject">Reject</button><button class="btn" value="polish">Polish</button><button class="btn" value="changes">Ask for changes</button><button class="btn good" value="approve">Approve</button></div>`
    : `${r.note ? `<blockquote class="dim" style="margin:0">Your note: ${esc(r.note)}</blockquote>` : ''}<div class="actions"><button type="button" class="btn" data-close>Close</button></div>`}</form>`,
    async (d, btn) => { await api(`/api/reviews/${id}/action`, { action: btn.value, note: d.note }); toast({ approve: 'Approved', changes: 'Sent back with your note', polish: 'Sent back for polish', reject: 'Rejected and lesson saved' }[btn.value]); });
}
function more() {
  const w = ws();
  dialog(`<div class="dbody"><h2>${esc(w.name)}</h2>
    ${ST.workspaces.filter(x => x.id !== w.id).map(x => `<button class="btn" data-ws="${x.id}" data-close>Switch to ${esc(x.name)}</button>`).join('')}
    <a class="btn" href="#village" data-close>Village</a><a class="btn" href="#team" data-close>Team</a><a class="btn" href="#tasks" data-close>Tasks</a><a class="btn" href="#projects" data-close>Projects</a><a class="btn" href="#library" data-close>Library</a>${w.hasMarket ? '<a class="btn" href="#market" data-close>Market</a>' : ''}<a class="btn" href="#settings" data-close>Settings</a></div>`);
}

/* ---------- events ---------- */
function switchWs(id) { wsId = id; localStorage.setItem('ns_ws', id); $('#wsMenu').hidden = true; if (galaxy) { galaxy.destroy(); galaxy = null; } openNote = null; marketData = null; act(load); }
document.addEventListener('click', (e) => {
  const w = e.target.closest('[data-ws]'); if (w) return switchWs(w.dataset.ws);
  if (e.target.closest('#wsBtn')) { $('#wsMenu').hidden = !$('#wsMenu').hidden; return; }
  $('#wsMenu').hidden = true;
  const el = e.target.closest('[data-act]'); if (!el) return;
  const { act: a, id } = el.dataset;
  if (a === 'more') { e.preventDefault(); more(); }
  else if (a === 'newProject') newProject();
  else if (a === 'editProject') editProject(id);
  else if (a === 'newTask') newTask(el.dataset.agent);
  else if (a === 'reply') reply(id);
  else if (a === 'openReview') { e.preventDefault(); act(() => openReview(id)); }
  else if (a === 'rtab') { reviewTab = id; render(true); }
  else if (a === 'msort') { marketSort = id; render(true); }
  else if (a === 'meetNow') act(async () => { await api('/api/meeting/start', {}); toast('Meeting called. The team is heading to the village square.'); await load(); render(true); });
  else if (a === 'meetAct') act(async () => { await api('/api/meeting/action', { meetingId: id, index: el.dataset.i, do: el.dataset.do }); toast(el.dataset.do === 'drop' ? 'Dropped' : 'Started'); await load(); render(true); });
  else if (a === 'mic') micToggle();
  else if (a === 'mineOpen') mineOpen(id);
  else if (a === 'mineDelete') act(async () => { if (!confirm('Remove this asset from My assets? Its files are deleted from Roblox Game Factory.')) return; await api('/api/myassets/delete', { id }); dlg.close(); mine = await api('/api/myassets'); render(true); toast('Removed'); });
  else if (a === 'shelfMore') shelfLoad(true);
  else if (a === 'useAsset') act(async () => { if (dlg.open) dlg.close(); const games = ST.projects.filter(p => !p.desk && p.workspace === ws().id); const pick = games.length ? prompt('Which game is it for? Type the number:\n' + games.map((p, i) => `${i + 1}. ${p.name}`).join('\n') + '\n(leave empty for no game yet)', '1') : ''; if (pick === null) return; const pr = games[+pick - 1]; await api('/api/assets/use', { ws: ws().id, id, projectId: pr ? pr.id : '' }); toast('The Librarian is getting it' + (pr ? ' for ' + pr.name : '')); });
  else if (a === 'useStarter') act(async () => { await api('/api/starters/start', { ws: ws().id, id }); toast('The Lead is starting your new game'); await load(); location.hash = '#projects'; });
  else if (a === 'marketRefresh') { marketData = null; marketErr = ''; render(true); loadMarket(true); }
  else if (a === 'pause') act(() => api('/api/projects/' + id, { paused: !proj(id).paused }));
  else if (a === 'taskAct') act(() => api(`/api/tasks/${id}/action`, { action: el.dataset.do }));
  else if (a === 'pitch') act(() => api(`/api/pitches/${id}/action`, { action: el.dataset.do }));
  else if (a === 'keyRemove') act(async () => { await api('/api/keys', { name: el.dataset.name, value: '' }); toast('Removed'); await load(); render(true); });
  else if (a === 'cfTest') act(async () => { toast('Testing…'); await api('/api/keys/test', {}); toast('Cloudflare is working'); });
  else if (a === 'checkAgents') act(async () => { const c = await api('/api/agents/check', {}); await load(); render(true); toast(c.found ? 'Claude Code found' : 'Claude Code still not found', !c.found); });
  else if (a === 'testAgents') act(async () => { testing = true; agentTest = null; render(true); try { agentTest = await api('/api/agents/test', {}); } finally { testing = false; } await load(); render(true); });
  else if (a === 'clearDemo') act(async () => { const r = await api('/api/demo/clear', {}); await load(); render(true); toast(`Cleared ${r.removedTasks + r.removedReviews} demo items${r.requeued ? `; ${r.requeued} task${r.requeued === 1 ? '' : 's'} ${r.live ? 'queued to run for real' : 'stopped until agents are live'}` : ''}`); });
  else if (a === 'copyCmd') { const i = $('#installCmd'); i.select(); if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(() => toast('Copied'), () => toast('Press Ctrl+C to copy')); else toast('Press Ctrl+C to copy'); }
  else if (a === 'vclose') { villagePick = null; render(true); }
  else if (a === 'unpic') { pendingPics.splice(Number(id), 1); render(true); }
  else if (a === 'gameRemove') act(async () => { await api('/api/games/' + id, { remove: true }); await load(); render(true); toast('Removed'); });
  else if (a === 'closeNote') closeNote();
  else if (a === 'vfocus') galaxy && galaxy.focus(id);
  else if (a === 'vreset') { galaxy && galaxy.reset(); closeNote(); }
  else if (a === 'vzoom') galaxy && galaxy.zoomBy(Number(id));
  else if (a === 'vlinks') el.setAttribute('aria-pressed', String(galaxy.toggleLinks()));
  else if (a === 'vpause') el.setAttribute('aria-pressed', String(galaxy.togglePause()));
  else if (a === 'vwatch') { const on = el.getAttribute('aria-pressed') !== 'true'; el.setAttribute('aria-pressed', String(on)); galaxy.setWatch(on); toast(on ? 'Following the agents: the map flies to each page they read' : 'Stopped following'); }
  else if (a === 'vstats') { const b = $('#vstatsbox'); b.hidden = !b.hidden; if (!b.hidden) b.innerHTML = vaultStatsPanel(); }
  else if (a === 'vfly') { $('#vstatsbox').hidden = true; galaxy.flyTo(id); }
  else if (a === 'vopen') { $('#vstatsbox').hidden = true; galaxy.flyTo(id); showNote(id); }
  else if (a === 'vsearch') { const b = $('#vsearchbox'); b.hidden = !b.hidden; if (!b.hidden) { $('#vq').value = ''; vaultSearch(''); $('#vq').focus(); } }
  else if (a === 'vhit') { $('#vsearchbox').hidden = true; galaxy.flyTo(id); const [nid, rule] = id.split('#'); showNote(nid, rule ? Number(rule) : null); }
  else if (a === 'vrefresh') { galaxy.destroy(); galaxy = null; render(true); }
  else if (a === 'wl') { const n = vaultGraph && vaultGraph.nodes.find(n => n.title.toLowerCase() === el.dataset.title.toLowerCase()); n ? showNote(n.id) : toast('That note does not exist yet', true); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form=settings]'); if (!f) return;
  e.preventDefault();
  act(async () => { await api('/api/settings', Object.fromEntries(new FormData(f))); toast('Saved'); await load(); render(true); });
});
document.addEventListener('submit', (e) => {
  const k = e.target.closest('[data-form=key]'), c = e.target.closest('[data-form=cf]');
  if (!k && !c) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  act(async () => {
    if (k) { if (!d.value) throw new Error('Paste the key first'); await api('/api/keys', { name: k.dataset.name, value: d.value }); }
    else { await api('/api/settings', { cfAccountId: d.cfAccountId, cfModel: d.cfModel }); if (d.value) await api('/api/keys', { name: 'cloudflare', value: d.value }); }
    toast('Saved'); await load(); render(true);
  });
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form=domain]'); if (!f) return;
  e.preventDefault();
  act(async () => { await api('/api/settings', { domain: new FormData(f).get('domain') }); access = null; toast('Saved'); await load(); render(true); });
});
document.addEventListener('submit', (e) => {
  const c = e.target.closest('[data-form=chat]'), g = e.target.closest('[data-form=addGame]');
  if (!c && !g) return;
  e.preventDefault();
  if (c) act(async () => { if (rec) rec.stop(); recBase = ''; const text = $('#chatText').value; await api('/api/chat', { ws: wsId, text, images: pendingPics.map(data => ({ data })) }); pendingPics = []; $('#chatText').value = ''; await load(); render(true); const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; });
  else act(async () => { toast('Looking up the game…'); await api('/api/games', { ws: wsId, link: new FormData(g).get('link') }); await load(); render(true); toast('Game added'); });
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'picInput') return addPics(e.target.files);
  if (e.target.id === 'mineFiles' || e.target.id === 'mineFolder') return act(() => importMine([...e.target.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name }))));
  if (e.target.id === 'libFiles' || e.target.id === 'libFolder') return act(() => importFiles([...e.target.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name }))));
  const gm = e.target.closest('[data-act-change=gameRobux], [data-act-change=gameProject]');
  if (gm) return act(async () => { await api('/api/games/' + gm.dataset.id, gm.dataset.actChange === 'gameRobux' ? { robux: gm.value } : { projectId: gm.value }); await load(); toast('Saved'); });
  const el = e.target.closest('[data-act-change]'); if (!el) return;
  if (el.dataset.actChange === 'mineKind') { mineKind = el.value; $('#mineGrid').innerHTML = mineGrid(); return; }
  if (el.dataset.actChange === 'shelfKind' || el.dataset.actChange === 'shelfStatus') { shelf[el.dataset.actChange === 'shelfKind' ? 'kind' : 'status'] = el.value; shelfLoad(false); return; }
  if (el.dataset.actChange === 'meetPick') { meetingPick = el.value; render(true); return; }
  const body = { ws: wsId, agentId: el.dataset.agent };
  if (el.dataset.actChange === 'agentModel') body.model = el.value; else body.freeFirst = el.checked;
  act(async () => { await api('/api/agents/brain', body); toast('Saved'); el.blur(); });
});
document.addEventListener('focusout', () => setTimeout(() => { if (dirty) render(); }, 0));
window.addEventListener('hashchange', go);

let reload = 0;
function connect() {
  const es = new EventSource('/api/stream');
  const bump = () => { clearTimeout(reload); reload = setTimeout(() => act(load), 200); };
  es.addEventListener('state', bump);
  es.addEventListener('event', (m) => {
    bump();
    try { const ev = JSON.parse(m.data); if (galaxy && ev.noteId) { const a = agent(ev.agentId); galaxy.pulse(ev.noteId, a.color, a.name, a.id); } } catch {}
  });
  es.onopen = () => act(load);
}
go(); act(load).then(connect);

// Pictures dropped or pasted on the chat; files and folders dropped on the library.
document.addEventListener('dragover', (e) => { if (route === 'chat' || route === 'library') { e.preventDefault(); const z = e.target.closest && e.target.closest('#assetDrop') ? '#assetDrop' : '#dropZone'; $('#assetDrop')?.classList.toggle('over', z === '#assetDrop'); $('#dropZone')?.classList.toggle('over', z === '#dropZone'); } });
document.addEventListener('dragleave', () => { $('#dropZone')?.classList.remove('over'); $('#assetDrop')?.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  if (route !== 'chat' && route !== 'library') return;
  e.preventDefault(); $('#dropZone')?.classList.remove('over'); $('#assetDrop')?.classList.remove('over');
  if (route === 'chat') addPics(e.dataTransfer.files);
  else if (e.target.closest && e.target.closest('#assetDrop')) act(async () => importMine(await droppedFiles(e.dataTransfer)));
  else act(async () => importFiles(await droppedFiles(e.dataTransfer)));
});
document.addEventListener('paste', (e) => { if (route === 'chat' && e.clipboardData && e.clipboardData.files.length) addPics(e.clipboardData.files); });
// Brain map: "/" searches, Escape closes the search and the stats panel.
document.addEventListener('input', (e) => { if (e.target.id === 'vq') vaultSearch(e.target.value); });
document.addEventListener('input', (e) => { if (e.target.id === 'mq') { mineQ = e.target.value; $('#mineGrid').innerHTML = mineGrid(); } });
let shelfT = 0; document.addEventListener('input', (e) => { if (e.target.id === 'aq') { shelf.q = e.target.value; clearTimeout(shelfT); shelfT = setTimeout(() => shelfLoad(false), 250); } });
document.addEventListener('keydown', (e) => {
  if (route !== 'vault' || !galaxy) return;
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#vsearchbox').hidden = false; $('#vq').value = ''; vaultSearch(''); $('#vq').focus(); }
  else if (e.key === 'Escape') { $('#vsearchbox').hidden = true; $('#vstatsbox').hidden = true; }
  else if (e.key === 'Enter' && e.target.id === 'vq') { const b = $('#vresults button'); if (b) b.click(); }
});
