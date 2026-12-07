// The creator outreach tab (page side). Runs on every www.tiktok.com page but does nothing unless the
// service worker hands this tab a step (lib/tiktok-outreach-lane.js): the inbox tab never gets one.
// On each page load: ask for the step, do it once, report. The worker then loads the next page.
//
//   search  the video search page: handles with their video link and caption, a few slow scrolls
//   vet     a profile page: the facts in #__UNIVERSAL_DATA_FOR_REHYDRATION__ and whether Message exists
//   send    /messages?u=<uid>: right person, no message yet, nothing blocking, paste once, Send once, look
//
// Everything site specific comes from the selector pack (outreach.* and the chat keys of tiktok.json), so a
// TikTok change is fixed from the server. A page that does not match sends one diagnostic.
(() => {
  const ACX = globalThis.ACX;
  if (!ACX || ACX.channel !== 'tiktok' || globalThis.__acxOutreach || window !== window.top) return;
  globalThis.__acxOutreach = true;

  const { q, qa, val, rx, squash, sleep, rand, waitFor, visible, textOf } = ACX;
  const QUIET = { quiet: true };
  const num = (key, fallback) => { const v = ACX.lookup(key); return typeof v === 'number' && v >= 0 ? v : fallback; };
  /** "/@Jake.Rides/video/1", "@jake.rides" or "jake.rides" -> "jake.rides". */
  const handleOf = (s) => {
    const m = /@([A-Za-z0-9._]{2,40})/.exec(String(s || '')) || /^([A-Za-z0-9._]{2,40})$/.exec(squash(s));
    return m ? m[1].toLowerCase() : '';
  };

  /** Short texts of toasts and pop ups (never the page itself). */
  function notices() {
    const out = [];
    for (const key of ['page.toast', 'page.dialog']) {
      for (const el of qa(key)) {
        const t = squash(textOf(el));
        if (t && t.length <= 600 && visible(el)) out.push(t);
      }
    }
    return out;
  }

  /** Why the page cannot be used right now: { blocked: captcha | logged_out | warning, notice }, or null. */
  function blocker() {
    if (/^\/login/.test(location.pathname)) return { blocked: 'logged_out', notice: '' };
    const cap = q('page.captcha', document, QUIET);
    if (cap && visible(cap)) return { blocked: 'captcha', notice: '' };
    for (const t of notices()) {
      if (rx('text.captcha').test(t)) return { blocked: 'captcha', notice: t };
      if (rx('outreach.text.login_wall').test(t) || rx('text.logged_out').test(t)) return { blocked: 'logged_out', notice: t };
      if (rx('outreach.text.warning').test(t) || rx('text.too_fast').test(t) || rx('text.dm_suspended').test(t)) return { blocked: 'warning', notice: t };
    }
    return null;
  }

  // ---- search -------------------------------------------------------------------------------------

  async function search(step) {
    const found = new Map();
    const collect = () => {
      for (const item of qa('outreach.search.item')) {
        const video = val('outreach.search.video_link', item);
        const handle = handleOf(val('outreach.search.handle', item)) || handleOf(video);
        if (!handle || found.has(handle)) continue;
        found.set(handle, { handle, video_url: video ? new URL(video, location.origin).href : '', caption: squash(val('outreach.search.caption', item)).slice(0, 300) });
      }
      // Safety net for a changed results layout: every video link carries its creator (/@handle/video/id).
      for (const a of qa('outreach.search.any_link')) {
        const handle = handleOf(a.getAttribute('href'));
        if (handle && !found.has(handle)) found.set(handle, { handle, video_url: a.href, caption: squash(a.getAttribute('title') || textOf(a)).slice(0, 300) });
      }
    };
    const ended = () => rx('outreach.text.no_more').test(squash(document.body?.innerText?.slice(-3000) || ''));
    await waitFor(() => blocker() || q('outreach.search.item', document, QUIET) || q('outreach.search.any_link', document, QUIET) || q('outreach.search.error', document, QUIET), { timeout: 20_000 });
    const max = num('outreach.search.max_items', 30);
    for (let i = 0; ; i++) {
      if (blocker()) break;
      collect();
      if (i >= num('outreach.search.scroll_steps', 5) || found.size >= max || ended()) break;
      window.scrollBy({ top: window.innerHeight * rand(0.6, 0.9), behavior: 'smooth' });
      await sleep(rand(1500, 3000));
    }
    const b = blocker();
    if (!found.size && !b) ACX.snapshot('tiktok.outreach.search_empty'); // a ready page with no results we can read
    return { items: [...found.values()].slice(0, max), ...(b || {}) };
  }

  // ---- vet -----------------------------------------------------------------------------------------

  async function vet() {
    await waitFor(() => blocker() || q('outreach.profile.data', document, QUIET), { timeout: 20_000 });
    const b = blocker();
    if (b) return b;
    let scope = null;
    try {
      const data = JSON.parse(q('outreach.profile.data', document, QUIET)?.textContent || 'null');
      scope = data?.__DEFAULT_SCOPE__?.[ACX.lookup('outreach.profile.data_key') || 'webapp.user-detail'] || null;
    } catch { scope = null; }
    if (!scope) {
      ACX.snapshot('tiktok.outreach.no_profile_data');
      return { data: false };
    }
    const user = scope.userInfo?.user || {};
    const stats = scope.userInfo?.stats || {};
    const code = Number(scope.statusCode ?? 0);
    // The button is drawn after the page wakes up: give it a few seconds.
    const button = code === 0 ? await waitFor(() => q('outreach.profile.message_button', document, QUIET), { timeout: 8000 }) : null;
    return {
      data: true, status_code: code, uid: String(user.id || ''), nickname: String(user.nickname || '').slice(0, 80),
      bio: String(user.signature || '').slice(0, 500),
      followers: Number(stats.followerCount ?? -1), videos: Number(stats.videoCount ?? -1),
      private: Boolean(user.privateAccount || user.secret), seller: Boolean(user.ttSeller), organisation: Boolean(user.isOrganization),
      message_button: Boolean(button),
    };
  }

  // ---- send ----------------------------------------------------------------------------------------

  const done = (outcome, reason, extra = {}) => ({ outcome, reason, ...extra });

  async function send(step) {
    const text = String(step.text || '').trim();
    const want = squash(step.handle).toLowerCase();
    const nick = squash(step.nickname).toLowerCase();
    const isThem = () => {
      const box = q('chat.box', document, QUIET);
      if (!box) return null;
      const h = handleOf(val('chat.unique_id', box));
      const n = squash(val('chat.nickname', box)).toLowerCase();
      return (h && h === want) || (!h && nick && n === nick) ? box : null;
    };
    await waitFor(() => blocker() || isThem(), { timeout: 20_000 });
    let b = blocker();
    if (b) return done('not_sent', '', b);
    const box = isThem();
    if (!box) {
      ACX.snapshot('tiktok.outreach.chat_missing', q('chat.box', document, QUIET) || document.body);
      return done('failed', q('chat.box', document, QUIET) ? 'The chat opened on someone else' : 'The chat did not open');
    }
    await sleep(rand(1500, 3000)); // let the chat's own messages load before deciding it is empty
    if (q('state.blocked_box', box, QUIET)) return done('skipped', 'You blocked this account');
    if (q('state.peer_unavailable', box, QUIET)) return done('skipped', squash(textOf(q('state.peer_unavailable', box, QUIET))).slice(0, 160) || 'Account not available');
    if (q('requests.box', box, QUIET)) return done('skipped', 'They already wrote to us');
    if (qa('message.item', box).length) return done('skipped', 'There is already a chat with them');
    const editor = q('composer.editor', box, QUIET);
    if (!editor) {
      const tip = q('state.request_pending', box, QUIET);
      if (tip && rx('text.request_pending').test(textOf(tip))) return done('skipped', 'A message request is already waiting');
      // Nothing was typed, so this is not a failed send. The server stops outreach if it keeps happening.
      ACX.snapshot('tiktok.outreach.no_composer', box);
      return done('skipped', 'No message box in their chat. They may only take messages from friends', { no_box: true });
    }

    // Paste once. If TikTok does not take it, nothing went: clear it and say so.
    const go = await ACX.toWorker({ type: 'outreach', op: 'typing' });
    if (!go || !go.ok) return done('failed', 'The extension restarted before typing');
    try {
      await ACX.insertText(editor, text);
    } catch (err) {
      await ACX.clearComposer(editor);
      return done('failed', `Could not type the message (${String(err?.message || err).slice(0, 80)})`);
    }
    const sendButton = () => { const el = q('composer.send', box, QUIET); return el && visible(el) ? el : null; };
    const button = await waitFor(sendButton, { timeout: 3000, interval: 150 });
    if (!button) {
      await ACX.clearComposer(editor);
      return done('failed', 'TikTok did not take the text');
    }
    await sleep(rand(600, 1400));
    b = blocker();
    if (b) { await ACX.clearComposer(editor); return done('not_sent', '', b); }
    ACX.click(button);

    // Ours is the only message in the chat: wait for it, then a few seconds more for a fail mark.
    const head = squash(text).slice(0, 40);
    const mine = () => qa('message.item', box).find((el) => squash(textOf(el)).includes(head)) || null;
    const item = await waitFor(mine, { timeout: 20_000, interval: 400 });
    if (!item) {
      b = blocker();
      if (squash(textOf(editor)).includes(head)) { await ACX.clearComposer(editor); return done(b ? 'not_sent' : 'failed', 'TikTok did not send it', b || {}); }
      ACX.snapshot('tiktok.outreach.unclear', box);
      return done('failed', 'Not sure it went. Not tried again', b || {});
    }
    await sleep(num('outreach.send_wait_ms', 5000));
    b = blocker();
    const notice = squash(textOf(q('message.notice', box, QUIET))).slice(0, 300);
    const warn = notice && (rx('outreach.text.warning').test(notice) || rx('text.too_fast').test(notice) || rx('text.dm_suspended').test(notice));
    const extra = b || (warn ? { blocked: 'warning', notice } : { notice });
    if (q('message.failed', item, QUIET) || q('message.failed', box, QUIET)) return done('failed', notice || 'TikTok marked it as not sent', extra);
    const tip = q('state.request_pending', box, QUIET);
    if (tip && rx('text.request_pending').test(textOf(tip))) return done('pending_request', '', { ...extra, text });
    return done('sent', '', { ...extra, text });
  }

  // ---- start ----------------------------------------------------------------------------------------

  const RUN = { search, vet, send };
  (async () => {
    const res = await ACX.toWorker({ type: 'outreach', op: 'step' });
    const step = res && res.step;
    if (!step || !RUN[step.step]) return; // not the outreach tab, or nothing to do on this page
    await ACX.loadPack();
    let result;
    try {
      result = await RUN[step.step](step);
    } catch (err) {
      ACX.diag('error', { where: `tiktok.outreach.${step.step}`, message: String(err?.message || err).slice(0, 300) });
      result = { outcome: 'failed', reason: 'Something went wrong on the page' };
    }
    await ACX.toWorker({ type: 'outreach', op: 'done', result });
  })();
})();
