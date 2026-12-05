// TikTok Studio comments tab (https://www.tiktok.com/tiktokstudio/comment). Runs after core.js in the
// isolated world, only on /tiktokstudio pages. Not a lane adapter: it never registers with core.js, so
// the inbox lane has nothing to call here. The service worker (lib/tiktok-comments-lane.js) asks it:
//   { acx: true, comments: 'read' }        -> { state, detail, comments: [{ id, handle, text, video_id, video_caption, created_at, own, replied }] }
//   { acx: true, comments: 'post', job }   -> { status: 'posted' | 'failed' | 'unclear', detail, stop? }
// Every selector and word comes from the pack (tiktok.json "comments"). The comment ids come from
// React's fiber, read by tiktok-comments-main.js in the page's own world.
(() => {
  const ACX = globalThis.ACX;
  if (!ACX || ACX.channel !== 'tiktok' || globalThis.__acxTtComments || window !== window.top) return;
  globalThis.__acxTtComments = true;

  const { q, qa, rx, squash, sleep, waitFor, click, textOf } = ACX;
  const QUIET = { quiet: true };
  const K = 'comments.';
  const onPage = () => location.pathname.startsWith('/tiktokstudio/comment');
  const num = (key, fallback) => { const v = ACX.lookup(K + key); return typeof v === 'number' && v >= 0 ? v : fallback; };

  /** Text of toasts and dialogs: where TikTok says "too fast" or asks to log in. */
  const noticeText = () => squash([...qa(`${K}toast`), ...qa('page.dialog')].map(textOf).join(' '));

  function stopState() {
    if (q('page.captcha', document, QUIET)) return { state: 'captcha', detail: 'TikTok shows a puzzle to solve' };
    const notice = noticeText();
    if (rx('text.logged_out').test(notice)) return { state: 'logged_out', detail: 'TikTok asks to log in' };
    if (rx(`${K}words.warning`).test(notice)) return { state: 'blocked', detail: `TikTok said: ${notice.slice(0, 120)}` };
    return null;
  }

  // One small census of the page per problem every 30 minutes: data-tt names and counts, never comment text.
  const censusAt = {};
  function census(where, extra = {}) {
    if (Date.now() - (censusAt[where] || 0) < 30 * 60_000) return;
    censusAt[where] = Date.now();
    const counts = {};
    for (const el of document.querySelectorAll('[data-tt]')) { const k = el.getAttribute('data-tt'); counts[k] = (counts[k] || 0) + 1; }
    ACX.diag('dom_snapshot', {
      where: `tiktok.comments.${where}`, path: location.pathname, ...extra,
      data_tt: Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 150)),
      textareas: document.querySelectorAll('textarea').length,
    });
  }

  const badged = (cell) => qa(`${K}badge`, cell).some((b) => rx(`${K}words.creator`).test(squash(textOf(b))));

  /** The comment threads in the DOM now, with their ids from the fiber. */
  function readRows() {
    const threads = qa(`${K}thread`);
    for (const t of threads) t.setAttribute('data-acx-ttc-t', '');
    document.dispatchEvent(new Event('acx-ttc-read'));
    for (const t of threads) t.removeAttribute('data-acx-ttc-t');
    const rows = [];
    let noId = 0;
    for (const el of threads) {
      let c = null;
      try { c = JSON.parse(el.getAttribute('data-acx-comment') || 'null'); } catch { c = null; }
      if (!c || !c.id) { noId++; continue; }
      const cells = qa(`${K}cell`, el);
      const top = cells[0] || el;
      if (!c.text) c.text = squash(textOf(q(`${K}text`, top, QUIET)));
      if (!c.handle) c.handle = (q(`${K}handle`, top, QUIET)?.getAttribute('href') || '').replace(/^\/@/, '').split(/[/?#]/)[0];
      rows.push({ ...c, own: badged(top), replied: cells.slice(1).some(badged), el });
    }
    return { rows, threads: threads.length, noId };
  }

  /** Move the list one step down (or to the top). The event makes the virtual list render in a hidden tab too. */
  async function scrollList(scroller, top = false) {
    const before = scroller.scrollTop;
    scroller.scrollTop = top ? 0 : before + Math.max(200, scroller.clientHeight * 0.8);
    scroller.dispatchEvent(new Event('scroll'));
    if (scroller.scrollTop === before) return false;
    await sleep(ACX.rand(1500, 2500));
    return true;
  }

  async function readPass() {
    if (!onPage()) return { state: 'away', detail: 'The tab is not on the comments page', comments: [] };
    await ACX.loadPack();
    await waitFor(() => q(`${K}ready`, document, QUIET) || stopState(), { timeout: 20_000, interval: 500 });
    const stop = stopState();
    if (stop) return { ...stop, comments: [] };
    if (!q(`${K}ready`, document, QUIET)) { census('not_ready'); return { state: 'loading', detail: 'The comments page did not load', comments: [] }; }
    await waitFor(() => !q(`${K}loading`, document, QUIET), { timeout: 10_000, interval: 300 });
    const scroller = q(`${K}scroller`, document, QUIET);
    if (scroller) await scrollList(scroller, true);
    const seen = new Map();
    let threads = 0;
    let noId = 0;
    const take = () => {
      const r = readRows();
      threads += r.threads; noId += r.noId;
      for (const { el, ...c } of r.rows) if (!seen.has(c.id)) seen.set(c.id, c);
    };
    take();
    // A few steps down at most: the list is newest first, and gentle reading is part of staying safe.
    for (let i = 0; scroller && i < num('scroll_steps', 3); i++) {
      if (!(await scrollList(scroller))) break;
      take();
    }
    if (scroller) await scrollList(scroller, true);
    if (!seen.size && !q(`${K}empty`, document, QUIET)) census('no_rows', { threads, no_id: noId });
    return { state: 'ready', detail: `${seen.size} comments read`, comments: [...seen.values()] };
  }

  /** The thread of one comment, scrolling down from the top to find it. */
  async function findThread(id) {
    const look = () => readRows().rows.find((r) => r.id === id) || null;
    const scroller = q(`${K}scroller`, document, QUIET);
    let hit = look();
    if (hit || !scroller) return hit;
    await scrollList(scroller, true);
    for (let i = 0; i <= num('scroll_steps', 3) + 2; i++) {
      hit = look();
      if (hit || !(await scrollList(scroller))) break;
    }
    return hit || look();
  }

  // Studio's reply box is a React textarea (maxLength 150): its paste handler or the native setter reach React's state.
  const setValue = (ta, text) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, text);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  };
  async function typeInto(ta, text) {
    const took = () => waitFor(() => ta.value === text, { timeout: 800, interval: 100 });
    ta.focus();
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    ta.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    if (await took()) return 'paste';
    if (ta.value) setValue(ta, '');
    setValue(ta, text);
    if (await took()) return 'setter';
    if (ta.value) setValue(ta, '');
    ta.focus();
    document.execCommand('insertText', false, text);
    if (await took()) return 'exec';
    if (ta.value) setValue(ta, '');
    return null;
  }

  async function post(job) {
    const text = squash(job && job.reply).slice(0, num('reply_max', 150));
    if (!text || !job.comment_id) return { status: 'failed', detail: 'empty_job' };
    if (!onPage()) return { status: 'failed', detail: 'not_on_comments_page' };
    await ACX.loadPack();
    const stop = stopState();
    if (stop) return { status: 'failed', detail: stop.state, stop: stop.state === 'blocked' };
    const hit = await findThread(String(job.comment_id));
    if (!hit) return { status: 'failed', detail: 'comment_not_on_screen' };
    if (hit.replied) return { status: 'failed', detail: 'already_replied' };
    const thread = hit.el;
    const top = qa(`${K}cell`, thread)[0] || thread;
    // The reply box is scoped to this thread: its textarea id repeats on every open box.
    let ta = q(`${K}reply_box`, thread, QUIET);
    if (!ta) {
      const btn = qa(`${K}action`, top).find((b) => rx(`${K}words.reply`).test(squash(textOf(b))));
      if (!btn) { census('no_reply_button'); return { status: 'failed', detail: 'reply_button_missing' }; }
      click(btn);
      ta = await waitFor(() => q(`${K}reply_box`, thread, QUIET), { timeout: 5000, interval: 200 });
    }
    if (!ta) { census('no_reply_box'); return { status: 'failed', detail: 'reply_box_missing' }; }
    if (ta.value) return { status: 'failed', detail: 'reply_box_busy' };
    const how = await typeInto(ta, text);
    if (!how) { census('not_typed'); return { status: 'failed', detail: 'text_not_taken' }; }
    // Rows are recycled as the list moves: still the same comment?
    if (readRows().rows.find((r) => r.el === thread)?.id !== String(job.comment_id)) { setValue(ta, ''); return { status: 'failed', detail: 'row_moved' }; }
    const send = await waitFor(() => q(`${K}send`, thread, QUIET), { timeout: 3000, interval: 150 });
    if (send) click(send); else ACX.key(ta, 'Enter');
    // From here the reply may have gone out: anything not clearly posted or refused is unclear, and never tried again.
    const verdict = await waitFor(() => {
      if (q('page.captcha', document, QUIET)) return { status: 'unclear', detail: 'captcha', stop: true };
      const notice = noticeText();
      if (rx(`${K}words.warning`).test(notice)) return { status: 'failed', detail: `TikTok said: ${notice.slice(0, 120)}`, stop: true };
      if (rx(`${K}words.posted`).test(notice)) return { status: 'posted', detail: how };
      const shown = qa(`${K}cell`, thread).slice(1).some((c) => badged(c) && squash(textOf(c)).includes(text));
      if (shown && !q(`${K}sending`, thread, QUIET) && !(ta.isConnected && ta.value)) return { status: 'posted', detail: how };
      return null;
    }, { timeout: 15_000, interval: 300 });
    if (!verdict) census('post_unclear', { method: how });
    return verdict || { status: 'unclear', detail: 'no_confirmation' };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    if (!msg || msg.acx !== true || !msg.comments) return false;
    const run = msg.comments === 'read' ? readPass() : msg.comments === 'post' ? post(msg.job) : Promise.resolve({ ok: false });
    run.then(respond, (err) => respond({ state: 'error', status: 'unclear', detail: String((err && err.message) || err).slice(0, 200), comments: [] }));
    return true;
  });
  // Tell the worker the page is here, so the first pass does not wait for the next alarm.
  if (onPage()) ACX.toWorker({ type: 'comments', op: 'ready' });
})();
