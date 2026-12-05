// TikTok Studio comments bridge. Runs in the page's own JavaScript world (MAIN) because only here can
// React's fiber be read: the comment id, the video and the exact time are not in the DOM.
//
// Rules for this file (as whatsapp-main.js):
//   * READ ONLY. It never clicks, types or posts anything, and makes no network calls.
//   * It adds nothing to window. The isolated script (tiktok-comments.js) marks the comment threads with
//     data-acx-ttc-t and fires "acx-ttc-read" on document; this file writes what it found on each one as
//     JSON in data-acx-comment. A DOM event runs every listener before dispatchEvent returns, so the
//     isolated script reads the attributes right after it fires the event.
(() => {
  if (location.hostname !== 'www.tiktok.com') return;

  const fiberOf = (el) => {
    for (const k of Object.keys(el)) if (k.startsWith('__reactFiber$')) return el[k];
    return null;
  };

  /** The `comment` prop of the nearest component above the element that has one. */
  function commentOf(el) {
    let f = fiberOf(el);
    for (let i = 0; f && i < 25; i++, f = f.return) {
      const c = f.memoizedProps && f.memoizedProps.comment;
      if (c && (c.commentId || c.cid)) return c;
    }
    return null;
  }

  const str = (v, max) => (v == null ? '' : String(v).slice(0, max));

  document.addEventListener('acx-ttc-read', () => {
    for (const el of document.querySelectorAll('[data-acx-ttc-t]')) {
      try {
        const c = commentOf(el);
        if (!c) { el.removeAttribute('data-acx-comment'); continue; }
        const user = c.user || {};
        const item = c.item || {};
        const t = Number(c.createTime || c.create_time);
        el.setAttribute('data-acx-comment', JSON.stringify({
          id: str(c.commentId || c.cid, 40),
          handle: str(user.uniqueId || user.unique_id, 60),
          text: str(c.text, 600),
          video_id: str(item.itemId || item.item_id || c.aweme_id, 40),
          video_caption: str(item.desc, 300),
          created_at: t > 0 ? t * 1000 : null,
        }));
      } catch { /* one odd row must not stop the rest */ }
    }
  });
})();
