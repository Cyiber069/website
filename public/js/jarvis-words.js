// Jarvis, the part with no browser in it: what the owner's words mean, and what Jarvis says about the
// shop and each customer. The microphone, the voice and the sending are in jarvis.js.
const NAME = '(?:jarvis|jervis|jarvas|jarves|jarvi|charvis|gervais)';
const WAKE = new RegExp(`\\b(?:(?:hey|hi|ok|okay|yo|hello|good morning|morning)[\\s,]+)?${NAME}\\b|\\b(?:hey|hi|ok|okay)[\\s,]+(?:travis|service|claude|claud)\\b`, 'i');

/** What was said after "Hey Jarvis", '' when it was only the name, null when the name was not said. */
export function wake(text) {
  const m = WAKE.exec(text);
  return m ? text.slice(m.index + m[0].length).replace(/^[\s,.!?]+/, '').trim() : null;
}

// The laptop's ears often write "Hey Javis", "A. Javis" or "Kay Jarvis" for it. The odd ones count only at the very start.
const HEY = /(?:\b(?:hey|hay|hi|ok|okay|yo|hello|good morning|morning)|^\W*(?:a|eh|[ktp]ay))[\s,.]+(?:j[aeu]r?v[aeiou][sz]+|jarvi|charvis|gervais|(?<=\b(?:hey|hay|hi|ok|okay)[\s,.]+)(?:travis|claude|claud))\b/i;
/** Only his name, as the first word: "Jarvis, what's happening". Not in a talk about him ("Jarvis is quick"). */
const BARE = /^\W*(?:jarvis|jervis|jarvas|jarves|javis)\b(?!['’]s\b)(?![\s,]+(?:is|was|are|has|had|does|did|doesn't|didn't|isn't|keeps|said|says|will|won't|and|or|the|app|bot|thing)\b)/i;
/** The same for the laptop app, which hears the owner all day: "Hey Jarvis" anywhere, the bare name only at the start. */
export function called(text) {
  const m = HEY.exec(text) ?? BARE.exec(text);
  return m ? text.slice(m.index + m[0].length).replace(/^[\s,.!?]+/, '').trim() : null;
}

// The conversation of the laptop app. CUT stops what he says or does, BYE ends the talk.
/** A sentence that is clearly not over yet. */
const UNFINISHED = /(?:,|\b(?:and|but|or|so|because|that|the|a|an|to|with|for|of|in|on|if|then|like|um|uh|my|your|his|her|their|is|are|was|can you|i want|i need))[\s.…]*$/i;
/** A whole order that ends in one of those words: "Turn it on." "Send that." */
const SHORT = /^\W*(?:(?:please|now|ok|okay|yes|yeah|jarvis),? )*(?:turn|switch|put|log|sign|send|delete|read|do|open|play|show|save|keep|use|try|fix|like|remember|forget|i think) .{0,25}\b(?:that|on|in|so)\.\s*$|^\W*do (?:that|so)\.\s*$/i;
export const CUT = /^(?:(?:please|jarvis|ok|okay|no|hey|yeah) )*(?:stop|shut up|be quiet|quiet|wait|hold on|pause|cancel|never ?mind|forget it)(?: (?:stop|talking|it|that|now|please|jarvis|wait|no))*$/;
export const BYE = /^(?:(?:ok|okay|alright|cool|no|nah|nope|yes|yeah|yep|thanks|thank you|and) )*(?:that's all(?: for now)?|that is all|that's it(?: for now)?|goodbye|bye|go to sleep|stop listening|talk (?:to you )?later|see you(?: later)?|i'm done|we're done|nothing else)(?: (?:thanks|things|thank you|jarvis|for now))*$/;
/** How long he waits for more before he answers. Somebody in the middle of a longer story stops to think, so the more was said the
 *  longer. Measured on 392 pauses of real people (LiveKit eot-bench): the old half a second cut off half of them. Whoever goes on
 *  after it is joined again before he says a word, so a question goes out a little sooner. */
export const pause = (t) => (/^\W*(?:yes|yeah|no|nope|stop|send it|do it|go ahead|ok|okay)\W*$/i.test(t) ? 300 : UNFINISHED.test(t) && !SHORT.test(t) ? 3200 : /\?\s*$/.test(t) ? 800 : t.trim().split(/\s+/).length <= 6 ? 1000 : 1500);

const YES = /^(?:(?:yes|yeah|yep|yup|sure|ok|okay|perfect|great|good|please|now|just|and|go ahead|send (?:it|that|this|the draft|the message|the reply|your reply|your draft)|send|do it|go for it|that's (?:good|fine|perfect)|(?:looks|sounds) good)\s*)+$/;
const CHANGE = /^(?:(?:no|nah|actually|wait|yeah|but|please|can you|let's)[\s,]+)*(?:change|redo|rewrite|try again|write it again|say it again differently)\b(?:\s+(?:it|that|this|the message|the reply))?(?:\s+to(?:\s+say)?\b)?\s*(.*)$/i;
const NO = /^(?:no|nope|nah|cancel|never ?mind|do not send|don't send|don't|forget it|leave it|not that)\b/;
const STOP = /^(?:(?:ok|okay|thanks|thank you|please)\s+)*(?:stop|stop talking|be quiet|quiet|shut up|go to sleep|sleep|that's all|that is all|that's it|goodbye|bye|we're done|i'm done|thanks|thank you)$/;
const NEXT = /^(?:(?:ok|okay|yeah|just|please|and|no)\s+)*(?:next|skip|skip (?:it|this|that|him|her|them)|leave (?:it|this|him|her|them)|move on|go (?:on|to the next)|next (?:one|customer|client|person|please)|who's next|give me (?:the next|another)(?: one| customer| client)?)$/;
const AGAIN = /^(?:please\s+)?(?:repeat(?: that| it)?|say (?:that|it) again|come again|what did (?:they|he|she|you) say|pardon|again|read (?:it|that) again)$/;
const READ = /^(?:(?:can you|please)\s+)*(?:read|show|open|tell me) (?:me )?(?:the )?(?:whole |full |last )?(?:chat|conversation|messages)$/;
const DONE = /^(?:(?:ok|okay|just|please)\s+)*(?:mark (?:it|this|that) (?:as )?done|clear (?:it|this|that)|dismiss(?: it| this| that)?|i (?:already )?(?:answered|handled|sorted|did) (?:it|this|that|them|him|her)|it's done|already done)$/;
const BRIEF = /\b(?:morning routine|routine|brief(?:ing)?|catch me up|start (?:my|the) day|(?:what's|what is) (?:going on|happening|new)|check (?:my |the )?(?:urgent|messages|customers|customer messages)|(?:who|what) needs me|good morning)\b|^morning$/;
const OPEN = /^(?:(?:can you|could you|please|just|and|now)[\s,]+)*(open|go to|take me to|pull up|bring up|show me|search(?: google)?(?: for)?|google)(?: up)?\s+(.+)$/i;
const REPLY = /^(?:(?:yeah|yes|ok|okay|no|just|please|can you|could you|so|right|alright|and|then|you can)[\s,]+)*(?:let (?:him|her|them) know|(?:say|tell|reply|respond|answer|write|message)\b(?! me\b))(?:\s+(?:back|to))?(?:\s+(?:him|her|them|this customer|the customer|that customer))?(?:\s+(?:back|with this|with that|like this|with|saying|this|that))*\s*(.*)$/i;
const ASK = /^(?:(?:and|so|ok|okay|but|yeah)\s+)*(?:tell me|what|who|how|when|where|why|which|is|are|was|did|do|does|has|have|find|check|look up|can you (?:check|find|look|tell me)|give me)\b/i;
const ORDER = /\border\s*(?:number\s*)?#?\s*\d{4,}/i;

/** The owner's words as one thing to do. mode: 'idle' (no customer open), 'card' (a customer is open), 'dictate' (the next words are the reply), 'confirm' (a message was read out and waits for a yes). */
export function parse(said, mode) {
  const text = (wake(said) ?? said).trim();
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/[.,!?;:]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return { act: 'hello' };
  if (STOP.test(t)) return { act: 'stop' };
  if (mode === 'dictate') return NO.test(t) && t.split(' ').length < 4 ? { act: 'no' } : NEXT.test(t) ? { act: 'next' } : { act: 'reply', text };
  if (NEXT.test(t)) return { act: 'next' };
  if (AGAIN.test(t)) return { act: 'again' };
  if (mode === 'confirm') {
    const change = CHANGE.exec(text);
    if (change) return { act: 'change', text: change[1].trim() };
    if (NO.test(t)) return { act: 'no' };
    return YES.test(t) ? { act: 'send' } : { act: 'unsure' };
  }
  if (mode === 'card') {
    if (READ.test(t)) return { act: 'read' };
    if (DONE.test(t)) return { act: 'done' };
    // A drafted reply goes out only on a clear "send it": a lone "yeah" is often just the start of a sentence.
    if (YES.test(t)) return /\bsend\b|\bgo ahead\b|\bdo it\b/.test(t) ? { act: 'send' } : { act: 'unsure' };
  }
  const open = OPEN.exec(text.replace(/[.?!]+$/, ''));
  if (open) {
    const go = place(open[2], /search|google/i.test(open[1]));
    if (go && (go.known || /^(?:open|search|google)/i.test(open[1]))) return { act: 'open', go };
  }
  if (BRIEF.test(t)) return { act: 'brief' };
  if (mode === 'card' && !ORDER.test(t)) {
    const r = REPLY.exec(text);
    if (r) return { act: 'reply', text: r[1].replace(/^to /i, 'please ').trim() };
    if (!ASK.test(t) && t.split(' ').length > 3) return { act: 'reply', text };
  }
  return t.split(' ').length > 1 ? { act: 'ask', text } : { act: 'unsure' };
}

const SHOP = 'https://admin.shopify.com/store/pwxkdf-c3';
// [words, where, what Jarvis calls it]. '#/' is a dashboard screen, 'lane:' the laptop's own pinned tab.
const PLACES = [
  [/\bacx details\b|\bask (?:the )?(?:agent|ai)\b/, '#/ask', 'ACX Details'],
  [/\btiktok studio\b/, 'https://www.tiktok.com/tiktokstudio', 'TikTok Studio'],
  [/\bwhat'?s ?app\b/, 'lane:whatsapp', 'WhatsApp'], [/\bg ?mail\b|\be ?mails?\b/, 'lane:gmail', 'Gmail'], [/\btik ?tok\b/, 'lane:tiktok', 'TikTok'],
  [/\burgent\b/, '#/urgent', 'Urgent'], [/\binbox\b/, '#/inbox', 'the Inbox'], [/\blive\b|\bdashboard\b|\bhome\b/, '#/live', 'Live'],
  [/\brecovery\b|\babandoned\b/, '#/recovery', 'Recovery'], [/\bdiscounts?\b|\bcodes\b/, '#/discounts', 'Discount codes'], [/\bknowledge\b/, '#/knowledge', 'Knowledge'],
  [/\breport\b/, '#/report', 'the weekly report'], [/\bconnections?\b|\bsettings\b/, '#/connections', 'Connections'], [/\bhealth\b/, '#/health', 'Health'], [/\bcomments\b/, '#/comments', 'Comments'],
  [/\bproducts?\b/, `${SHOP}/products`, 'your products'], [/\banalytics\b/, `${SHOP}/analytics`, 'your analytics'], [/\borders?\b/, `${SHOP}/orders`, 'your orders'],
  [/\bshopify\b/, SHOP, 'Shopify'], [/\bsales\b/, '#/sales', 'Sales'], [/\b(?:our|my|the) (?:web ?site|store|shop|site)\b|\bacx ?e ?bikes\b/, 'https://acxebikes.com', 'the website'],
  [/\bcanva\b/, 'https://www.canva.com', 'Canva'], [/\byou ?tube\b/, 'https://www.youtube.com', 'YouTube'], [/\binstagram\b/, 'https://www.instagram.com', 'Instagram'],
  [/\bfacebook\b|\bads manager\b|\bmeta\b/, 'https://business.facebook.com', 'Meta Business'], [/\bclaude\b/, 'https://claude.ai', 'Claude'],
];
/** Where "open ..." goes: { url, name, known }. Something it does not know is a web address when it sounds like one, else a Google search. */
export function place(words, search = false) {
  const t = words.toLowerCase().trim();
  const google = { url: `https://www.google.com/search?q=${encodeURIComponent(words.trim())}`, name: `a search for ${words.trim()}`, known: false };
  if (!t) return null;
  if (search) return google;
  // only: nothing but the place was said. "Open the email from Sam" is a question about an email.
  const only = (what) => !t.replace(what, ' ').replace(/\b(?:my|the|our|your|me|up|page|screen|tab|app|website|site|shopify|on|in|carts?|checkouts?|for|now|please|jarvis|sir)\b/g, ' ').replace(/[\s,]+/g, '');
  const order = /\border\s*(?:number\s*)?#?\s*(\d{4,7})\b/.exec(t);
  if (order) return { url: `${SHOP}/orders?query=${order[1]}`, name: `order ${order[1]}`, known: true, only: only(order[0]) };
  const hit = PLACES.find(([re]) => re.test(t));
  if (hit) return { url: hit[1], name: hit[2], known: true, only: only(new RegExp(hit[0].source, 'g')) };
  const site = t.replace(/\s+dot\s+/g, '.').replace(/\s+/g, '');
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(site) ? { url: `https://${site}`, name: site, known: false } : google;
}

/** Text the way it should sound: no links, markdown or emojis, and order numbers one digit at a time. */
export function speakable(text) {
  return String(text ?? '')
    .replace(/https?:\/\/\S+|\bwww\.\S+/g, 'a link')
    .replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '')
    .replace(/(#|\border (?:number )?#?)(\d{4,7})\b/gi, (_, w, n) => `${w === '#' ? 'order ' : w.replace('#', '')}${[...n].join(' ')}`)
    .replace(/[*_`#>]+/g, ' ').replace(/\s*\n+\s*/g, '. ').replace(/([.!?,:])\s*\.(?=\s|$)/g, '$1').replace(/\s+/g, ' ').trim();
}

/** Short pieces at sentence ends: Chrome goes silent in the middle of one long piece. */
export function pieces(text, max = 180) {
  const out = [];
  for (const s of text.split(/(?<=[.!?]["')]?)\s+/)) {
    let rest = s.trim();
    while (rest.length > max) { const at = rest.lastIndexOf(' ', max); const cut = at > 40 ? at : max; out.push(rest.slice(0, cut)); rest = rest.slice(cut).trim(); }
    if (rest) out.push(rest);
  }
  return out;
}

const CHANNEL = { whatsapp: 'WhatsApp', gmail: 'email', tiktok: 'TikTok' };
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, t.lastIndexOf(' ', n))} and more` : t; };
/** A message read back before it goes. A very long one is on the screen in full. */
export const readOut = (s) => { const t = clip(s, 900); return t.endsWith(' and more') ? `${t}. The rest is on your screen.` : end(t); };
const end = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function ago(ms) {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? plural(m, 'minute ago', 'minutes ago') : m < 2880 ? plural(Math.round(m / 60), 'hour ago', 'hours ago') : plural(Math.round(m / 1440), 'day ago', 'days ago');
}

/** Who to go through, money back first and then the longest wait, with drafts that need a yes at the end. */
export function queueOf(data) {
  const money = (u) => (u.category === 'refund_return' ? 0 : 1);
  return [...[...(data.urgent || [])].sort((a, b) => money(a) - money(b) || a.created_at - b.created_at),
    ...(data.review || []).map((r) => ({ ...r, review: true, draft: (r.parts || []).join('\n') }))];
}

export function briefing(ov, queue, hour = new Date().getHours()) {
  const c = ov?.counts || {};
  const money = queue.filter((u) => u.category === 'refund_return').length;
  return [
    hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.',
    ov && !ov.agent?.enabled ? 'The agent is switched off, so nobody is getting replies.' : ov && !ov.device?.online ? 'Your laptop agent is offline, so replies are waiting.' : '',
    ov ? `Today ${plural(c.inbound_today || 0, 'customer message', 'customer messages')} came in and I answered ${c.auto_today || 0} on my own.` : '',
    !queue.length ? 'Nothing needs you right now.' : `${plural(queue.length, 'customer needs', 'customers need')} you.${money ? ` ${money} ${money === 1 ? 'is' : 'are'} about money back.` : ''}`,
  ].filter(Boolean).join(' ');
}

export function cardLine(u, now = Date.now()) {
  const said = u.customer_message || [...(u.recent || [])].reverse().find((m) => m.direction === 'in')?.body || '';
  return [
    `${u.customer} on ${CHANNEL[u.channel] || u.channel}, ${ago(now - u.created_at)}.`,
    u.category === 'refund_return' ? 'This one is about money back.' : '',
    said ? `They said: ${end(clip(said, 420))}` : '',
    u.question && u.question !== said ? `What I need from you: ${end(clip(u.question, 300))}` : '',
    u.category === 'discount_code' ? 'You approve the code itself on the Urgent screen.' : '',
    u.draft ? `I would reply: ${readOut(u.draft)} Say send it, or tell me what to say.` : 'What should I say?',
  ].filter(Boolean).join(' ');
}

export function chatLine(u) {
  const last = (u.recent || []).slice(-6);
  return last.length ? last.map((m) => `${m.direction === 'in' ? 'They said' : 'We said'}: ${end(clip(m.body || 'a photo or voice note', 220))}`).join(' ') : 'I have no earlier messages from this chat.';
}
