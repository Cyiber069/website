// Whole short orders the hands do at once, with no AI. Anything longer or unclear goes to the brain.
const KEYS = { back: 'cmd+[', forward: 'cmd+]', refresh: 'cmd+r', reload: 'cmd+r', undo: 'cmd+z', redo: 'cmd+shift+z', 'copy(?: (?:it|that|this))?': 'cmd+c', 'paste(?: (?:it|that|this))?': 'cmd+v', save: 'cmd+s', 'select all': 'cmd+a', 'new tab': 'cmd+t', 'close (?:this |the )?tab': 'cmd+w', 'next tab': 'ctrl+tab', 'previous tab': 'ctrl+shift+tab', 'go to the top|scroll to the top': 'cmd+up', 'go to the bottom|scroll to the bottom': 'cmd+down' };
export function lane(words) {
  const t = words.toLowerCase().replace(/[.!?,]/g, '').replace(/^(?:(?:ok|okay|and|now|please|jarvis|can you|then) )+|(?: (?:please|for me|now|jarvis))+$/g, '').trim(); let m;
  if ((m = /^(?:scroll|go)(?: a (?:bit|little))?(?: more)? (up|down)(?: (?:a (?:bit|little)|more|again))*$/.exec(t))) return { do: 'scroll', text: m[1] };
  for (const [k, key] of Object.entries(KEYS)) if (new RegExp(`^(?:go |do )?(?:${k})(?: (?:the page|this page))?$`).test(t)) return { do: 'key', text: key };
  if ((m = /^(?:click|press|tap|hit)(?: on)? (?:the )?(.{1,40}?)(?: button| tab| link)?$/.exec(t)) && !/\b(?:and|then|first|last|one|it|that|this|there)\b/.test(m[1])) return { do: 'click', name: m[1] };
  return null;
}
/** The one thing with that name. Two or none: the brain looks. */
export function named(seen, name) { const all = [...seen.names].filter(([, n]) => n.toLowerCase().replace(/^\w+ /, '') === name); return all.length === 1 ? all[0][0] : null; }
