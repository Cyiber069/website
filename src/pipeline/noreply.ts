// Cheap check for customer messages that need no answer at all, so no AI call is spent on them.
/**
 * True for a message that needs no answer: streak counting ("day 12", "day 13 until I get a free kit"),
 * or a lone acknowledgement made only of emoji, reactions or a sticker.
 */
export function noReplyNeeded(body: string, kind = 'text'): boolean {
  if (kind === 'sticker') return true;
  const text = body.trim().toLowerCase();
  if (!text) return false;
  // Only emoji, punctuation or spaces.
  if (/^[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️\s!.?]+$/u.test(text)) return true;
  const streak = /^(day|dia|día|d)\s*#?\s*\d{1,3}\b(.*)$/u.exec(text);
  if (streak) {
    const rest = streak[2]!.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
    const words = rest ? rest.split(/\s+/) : [];
    // "day 12" alone, or with streak talk. "day 12 and my order still has not come" is a real question.
    if (words.length <= 3) return true;
    if (/\b(free|until|till|til|asking|texting|messaging|message|dm|streak|kit|bike|giveaway|win)\b/.test(rest) && !/\b(order|refund|delivery|delivered|parcel|tracking|broken|fault|help)\b/.test(rest)) return true;
  }
  return false;
}

// One to four closing words and nothing else: "ok", "thanks bro", "ok cheers mate", "perfect thank you".
const CLOSER = /^(?:(?:ok(?:ay|ie)?|k|kk|thanks?|thank (?:you|u)|thx|ty|cheers|ta|nice(?: one)?|perfect|great|cool|sound|sweet|lovely|brilliant|got it|will do|no worries|alright|aight|bet|safe)\s*){1,3}(?:bro|mate|man|pal|bud|fam|boss|sir|lad)?$/;
/**
 * True when the customer only signs off after a shop message that asked them nothing. No AI call is spent on
 * it: they get a ready made line back (signOffReply). After a question from the shop, "ok" is an answer, so the agent reads it.
 */
export function closesChat(body: string, lastShop: string | null | undefined): boolean {
  if (!lastShop || lastShop.includes('?')) return false;
  const text = body.toLowerCase().replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f!.,]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return text.length > 0 && text.length <= 40 && CLOSER.test(text);
}

// The owner's wording (2026-12-20): a thank you is never left on read, and the reply costs no credits.
const WELCOME = ["You're welcome 🙏 If you have any more questions just ask.", 'No worries 🙏 Any more questions, just message us here.'];
const WELCOME_ORDER = ["You're welcome 🙏 Just let me know when it arrives. Any questions before then, message us here."];
const NOTED = ['👍 If you have any more questions just ask.'];
const SIGN_OFFS = new Set([...WELCOME, ...WELCOME_ORDER, ...NOTED]);
/**
 * The line a lone sign off gets back, or null when our last message was already one of these lines
 * (they said thanks, we answered, they said ok: the chat is done and one reply is enough).
 * `aboutOrder`: we have messaged this customer about an order and our last message was about it.
 */
export function signOffReply(body: string, lastShop: string | null | undefined, aboutOrder = false): string | null {
  if (SIGN_OFFS.has((lastShop ?? '').trim())) return null;
  const lines = !/\b(?:thanks?|thank (?:you|u)|thx|ty|cheers|ta)\b/i.test(body) ? NOTED : aboutOrder ? WELCOME_ORDER : WELCOME;
  return lines[Math.floor(Math.random() * lines.length)]!;
}

/**
 * The name to store for a chat. A number that is not saved in WhatsApp shows as its own title: that never wipes a
 * name the owner gave the person (a send list, a thank you by order number).
 */
export const nameToStore = (reported: string, title: string, stored: string | null | undefined): string =>
  reported || (stored && /^[+\d][\d\s().-]{5,}$/.test(title) ? '' : title);
