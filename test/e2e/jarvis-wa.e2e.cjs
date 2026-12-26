// The WhatsApp Business of Jarvis (public/jarvis/wa.cjs) in the real Electron, against the WhatsApp mock of the extension tests. Under a minute.
//   xvfb-run -a <electron 45> test/e2e/jarvis-wa.e2e.cjs --no-sandbox
// Before noon run it with TZ=Asia/Tokyo: the mock writes yesterday's messages as a clock time, the real WhatsApp says Yesterday.
const electron = require('electron');
const assert = require('node:assert/strict');
const { existsSync, mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const { app, BrowserWindow } = electron, home = mkdtempSync(join(tmpdir(), 'jarvis-wa-')), MOCK = join(__dirname, 'mocks', 'whatsapp');
app.setPath('userData', home); app.on('window-all-closed', () => {});
const site = createServer((q, r) => { const js = q.url.includes('app.bundle.js'); r.writeHead(200, { 'content-type': js ? 'text/javascript' : 'text/html; charset=utf-8' }); 
  const body = readFileSync(join(MOCK, js ? 'app.bundle.js' : 'index.html'), 'utf8'); // the first load starts signed out, with the chats below
  r.end(js ? body : body.replace('<div id="app">', () => `<script>localStorage['wa-mock-state'] ??= ${JSON.stringify(JSON.stringify({ mode: 'qr', idForm: 'compound', filter: 'all', openJid: null, continueClicked: 0, sent: [], chats: CHATS })).replace(/</g, '\\u003c')}</script><div id="app">`));
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, find, ms = 15_000) => { for (const end = Date.now() + ms; ;) { const hit = await find(); if (hit) return hit; if (Date.now() > end) throw new Error(`${what} never happened`); await wait(100); } };
const win = () => BrowserWindow.getAllWindows()[0];
/** Runs in the page's own world, where the mock is. */
const page = (fn, ...a) => win().webContents.executeJavaScript(`(${fn})(...${JSON.stringify(a)})`);
const sent = () => page(() => mock.sent().map((m) => ({ title: m.title, text: m.text, trusted: m.trusted })));
const pass = (what) => console.log('PASS', what);

// Names and texts that would break out of a string or a page if they were ever pasted into code.
const NASTY = `Ann "the <b>boss</b>" O'Neil \`\${1}\` \\`, HTML = `<img src=x onerror="document.title='owned'"> "it's" </script> \${7} \\n \u2028 end`;
const chat = (title, texts, extra) => ({ jid: `${title.replace(/\W/g, '').length}${Math.abs([...title].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7))}@c.us`, title, avatar: 'default', unread: 0, draft: '', messages: texts.map(([fromMe, text, mins, more], i) => ({ id: `3EB0${String(i).padStart(4, '0')}${title.replace(/\W/g, '')}0000000000A1B2`, fromMe, text, kind: 'text', t: Date.now() - mins * 60_000, ack: fromMe ? 3 : null, ...more })), ...extra });
const CHATS = [
  chat('Jake', [[false, 'hi is the x1 in stock', 60], [true, 'yes mate plenty in stock', 59], [false, '', 30, { kind: 'image' }], [false, 'and this one', 29, { kind: 'image' }], [false, '', 28, { kind: 'voice' }], [false, 'great 👍 thanks', 27, { quoted: 'yes mate plenty in stock' }]], { unread: 3 }),
  chat('Jake Miller', [[false, 'hello', 100]]), chat('Lena', [[true, 'hi Lena', 200]]), chat('Drafty', [[false, 'you there?', 210]], { draft: 'half a thought' }),
  chat('Sam', [[false, 'one', 300]], { jid: '447700900001@c.us' }), chat('Sam', [[false, 'two', 310]], { jid: '447700900002@c.us' }),
  chat(NASTY, [[false, HTML, 320]], { unread: 1 }), chat('+44 7700 900456', [[false, 'wales?', 330]]), chat('Pinned Pete', [[true, 'old', 700]], { pinned: true }),
  ...Array.from({ length: 30 }, (_, i) => chat(`Customer ${i + 1}`, [[false, `note ${i + 1}`, 340 + i]], { unread: i === 28 ? 2 : 0 })),
];

async function main() {
  await new Promise((r) => site.listen(0, '127.0.0.1', r)); await app.whenReady();
  const url = `http://127.0.0.1:${site.address().port}`, seen = [], make = () => require('../../public/jarvis/wa.cjs')(electron, { url, onState: (s) => seen.push(s) });
  let wa = make(); await wait(300);
  assert.equal(await wa.state(), 'off'); assert.equal(BrowserWindow.getAllWindows().length, 0); await assert.rejects(wa.chats(), /not linked/); pass('never linked: no window, and it says so');

  await wa.link(); await until('the code', async () => (await wa.state()) === 'scan'); assert.ok(win().isVisible()); await assert.rejects(wa.send('Jake', 'x'), /scan the code/);
  const who = await page(async () => ({ ua: navigator.userAgent, node: typeof require + typeof process, langs: navigator.languages, note: Notification.permission, keeps: await navigator.storage.persist() }));
  assert.match(who.ua, /Chrome\/\d+\.0\.0\.0 Safari/); assert.doesNotMatch(who.ua, /electron|jarvis/i); assert.match(who.node, /undefined$/); assert.equal(who.note, 'denied'); assert.equal(who.keeps, true);
  await page(() => mock.set({ mode: 'main' })); await until('on', async () => (await wa.state()) === 'on'); await until('hidden again', () => !win().isVisible(), 8000);
  assert.deepEqual(seen, ['loading', 'scan', 'on']); assert.ok(existsSync(join(home, 'Partitions', 'wa-business', 'linked'))); pass('scan, then on, and the window hides itself');

  const list = await wa.chats({ limit: 12 }), names = list.map((c) => c.name);
  assert.deepEqual(names.slice(0, 4), ['Jake', 'Jake Miller', 'Lena', 'Drafty']); assert.equal(list.length, 12); assert.deepEqual([list[0].unread, list[0].mine, list[2].mine, list[0].last], [3, false, true, 'great 👍 thanks']); assert.ok(names.includes(NASTY)); assert.match(list[0].time, /^\d\d:\d\d$/);
  assert.ok(!names.includes('Pinned Pete')); assert.equal((await wa.chats({ limit: 60 })).length, CHATS.length);
  assert.deepEqual((await wa.chats({ unread: true })).map((c) => [c.name, c.unread]), [['Jake', 3], [NASTY, 1], ['Customer 29', 2]]); pass('the list, newest first, past what is on screen, and only the unread ones');

  const r = await wa.read('Jake'); assert.equal(r.name, 'Jake');
  assert.deepEqual(r.messages.map((m) => [m.from, m.text]), [['them', 'hi is the x1 in stock'], ['me', 'yes mate plenty in stock'], ['them', '[photo]'], ['them', '[photo] and this one'], ['them', '[voice note]'], ['them', 'great 👍 thanks']]); assert.ok(r.messages.every((m) => /\d\d:\d\d/.test(m.time)));
  assert.equal((await wa.read('+447700900456')).messages[0].text, 'wales?'); pass('reads both sides, photos and voice notes, and a phone number written otherwise');
  assert.deepEqual((await wa.find('jake')).map((c) => c.name), ['Jake', 'Jake Miller']); assert.equal((await wa.find('Lenna'))[0].name, 'Lena'); assert.equal((await wa.find('customer')).length, 5); pass('finds by a part and by a name heard wrong');

  assert.deepEqual(await wa.send('Lena', 'Your bike left today.'), { sent: true, name: 'Lena', text: 'Your bike left today.' });
  assert.deepEqual(await sent(), [{ title: 'Lena', text: 'Your bike left today.', trusted: true }]); assert.ok(!win().isVisible()); pass('sends with the window hidden, and the bubble is there');
  await wa.send('Lena', 'Hi Lena,\n1. *Open* the box\n2. Charge it 🔋\n\nBye'); assert.deepEqual((await sent()).slice(1).map((m) => m.text), ['Hi Lena,\n1. *Open* the box\n2. Charge it 🔋\nBye']); pass('more lines are one message'); // the mock drops empty lines
  await wa.send(NASTY, HTML); assert.equal((await sent()).at(-1).text.replace(/\s+/g, ' '), HTML.replace(/\s+/g, ' ')); assert.equal((await sent()).at(-1).title, NASTY); assert.equal((await wa.read(NASTY)).messages[0].text.replace(/\s+/g, ' '), HTML.replace(/\s+/g, ' ')); assert.equal(await page(() => document.title), 'WhatsApp'); pass('quotes and html in names and texts stay text');

  let n = (await sent()).length; const none = async (work, why) => { await assert.rejects(work, why); assert.equal((await sent()).length, n, 'something was sent'); };
  await none(wa.send('Sam', 'x'), /More than one chat is called "Sam"/); pass('the same name twice is refused');
  await none(wa.send('Jak', 'x'), /exactly "Jak".*"Jake", "Jake Miller"/); await none(wa.send('Lena', '  '), /no text/i); pass('nothing fits exactly: refused, with the names that come close');
  await none(wa.send('Drafty', 'x'), /unsent text/); await wa.chats({ limit: 1 }); assert.equal(await page(() => mock.chats().find((c) => c.title === 'Drafty').draft), 'half a thought'); pass('a draft that was there is not touched');

  // Under "Messages" a search shows the same chat again for each message with the word in it.
  await page(() => { new MutationObserver(() => { const g = document.querySelector('#pane-side [role="grid"]'); if (!g?.getAttribute('aria-label').startsWith('Search') || g.dataset.more || !g.querySelector('[title="Jake"]')) return; const end = g.children.length * 72, hit = g.querySelector('[title="Jake"]').closest('[role="row"]').cloneNode(true), h = document.createElement('div'); g.querySelectorAll('.extra').forEach((e) => e.remove()); h.setAttribute('role', 'row'); h.textContent = 'Messages'; h.style.transform = `translateY(${end}px)`; hit.style.transform = `translateY(${end + 72}px)`; h.className = hit.className = 'extra'; g.dataset.more = 1; g.append(h, hit); g.style.height = `${end + 144}px`; setTimeout(() => delete g.dataset.more); }).observe(document.body, { subtree: true, childList: true }); });
  assert.equal((await wa.read('Jake')).name, 'Jake'); pass('a message with the name in it is no second chat');

  await page(() => { window.swap = (e) => { if (e.target.closest('[role="row"]')?.querySelector('[title="Jake Miller"]')) { e.stopImmediatePropagation(); mock.open('Lena'); } }; document.addEventListener('mousedown', window.swap, true); });
  await none(wa.send('Jake Miller', 'x'), /did not open/); await page(() => document.removeEventListener('mousedown', window.swap, true));
  await page(() => { const at = () => document.querySelector('[data-testid="conversation-info-header-chat-title"]'); window.t = new MutationObserver(() => { if (document.querySelector('#main [aria-label="Send"]') && at().textContent !== 'Lena') at().textContent = 'Lena'; }); window.t.observe(document.body, { subtree: true, childList: true, attributes: true }); });
  await none(wa.send('Jake Miller', 'secret'), /Another chat/); await page(() => window.t.disconnect()); assert.ok((await page(() => mock.chats())).every((c) => !c.draft.includes('secret'))); pass('a wrong header is refused, before typing and before sending');

  await page(() => { window.eat = (e) => { if (e.target.closest('.send-slot')) e.stopImmediatePropagation(); }; document.addEventListener('click', window.eat, true); });
  await none(wa.send('Jake Miller', 'dead button'), /was not sent/); await page(() => document.removeEventListener('click', window.eat, true)); assert.equal(await page(() => mock.chats().find((c) => c.title === 'Jake Miller').draft), ''); pass('a dead Send button: not sent, and the box is empty again');
  await page(() => mock.showDialog('whatsnew')); await wa.send('Jake', 'after the news'); n++; assert.equal(await page(() => mock.state().continueClicked), 0); await page(() => mock.showDialog('unknown')); await none(wa.send('Jake', 'x'), /notice/); await page(() => mock.showDialog(null)); pass('news is closed with its cross, another notice is left to the owner');

  await page(() => mock.set({ idForm: 'bare' })); // the other shape WhatsApp has: ids without a side, icons without a name
  const both = await Promise.all([wa.send('Jake', 'for Jake'), wa.read('Lena', { limit: 2 }), wa.send('Jake Miller', 'for Miller')]);
  assert.deepEqual((await sent()).slice(n).map((m) => [m.title, m.text]), [['Jake', 'for Jake'], ['Jake Miller', 'for Miller']]); assert.deepEqual(both[1].messages.map((m) => m.from), ['me', 'me']); assert.equal((await wa.read('Jake', { limit: 3 })).messages[0].from, 'them'); pass('calls at the same time stay apart, also with the other shape of the page');

  await page(() => mock.set({ mode: 'qr' })); await until('signed out', async () => (await wa.state()) === 'scan'); await wait(300); assert.ok(!win().isVisible()); await page(() => mock.set({ mode: 'main' })); await until('back', async () => (await wa.state()) === 'on');
  win().show(); win().close(); await wait(200); assert.ok(win() && !win().isVisible()); pass('signed out later: says scan, stays hidden, and closing only hides');
  await wa.quit(); assert.equal(BrowserWindow.getAllWindows().length, 0); wa = make(); await until('on by itself', async () => (await wa.state()) === 'on'); assert.ok(!win().isVisible()); await wa.quit(); pass('linked before: opens by itself, hidden');
}
main().then(() => { console.log('ALL PASSED'); return 0; }, (e) => { console.error('FAIL', e.stack); return 1; }).then((code) => { site.close(); process.on('exit', () => rmSync(home, { recursive: true, force: true })); app.exit(code); });
