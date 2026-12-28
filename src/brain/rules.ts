// The owner's rules applied in code to whatever the model (or the mock) decided, plus the small
// helpers decide() needs to read a conversation. Pure functions: no database, no network.
import { localise } from './currency';
import type { DecideInput, HistoryMessage, Settings, ToneProfile } from '../types';
import {
  admitsAssistant, claimsHuman, languageName, looksLikeBotQuestion, saysWhatItIs, looksLikeOptOut, unsupportedNumbers, wordsOf, type RawDecision,
} from './prompt';
import { sanitizeDetailed, type StyleContext } from './style';
import { isSeriousTopic } from './tone';

// Fallback lines for when the model's own wording cannot be used. Written properly, with a capital
// at the start. The sanitizer still takes care of the final full stop.
const HOLDING: Record<string, string> = {
  en: 'Let me check that with the warehouse so I give you the right answer',   // the owner's own line (reply playbook)
  es: 'Déjame comprobarlo y te digo',
  fr: 'Je vérifie ça et je reviens vers vous',
  de: 'Ich kläre das kurz und melde mich',
  it: 'Controllo e ti faccio sapere',
  nl: 'Ik zoek het even voor je uit',
  pt: 'Vou verificar e já te digo',
  pl: 'Sprawdzę to i dam znać',
};
export const holdingLine = (language: string): string => HOLDING[language] ?? HOLDING.en!;

/** What to say when the customer sent something that cannot be opened. Honest, and it often gets the question typed out. */
export function mediaHoldingLine(kinds: string[], language: string): string {
  if (language !== 'en') return holdingLine(language);
  if (kinds.every((k) => k === 'voice')) return "Sorry, I can't play voice notes on here. Can you type it out for me?";
  return 'Let me get someone to take a look at that for you';
}

/** Notes for the prompt from the tone analysis. The reply language follows the customer here. */
export function promptToneNotes(notes: string[], tone: ToneProfile): string[] {
  const out = notes.filter((n) => !/^customer wrote in /.test(n));
  if (tone.language !== 'en') out.unshift(`the customer writes in ${languageName(tone.language)}: reply in ${languageName(tone.language)}, short plain sentences`);
  return out;
}

/** The customer messages that have not been answered yet: everything after the last message we sent. */
export function pendingInbound(history: HistoryMessage[]): HistoryMessage[] {
  let i = history.length;
  while (i > 0 && history[i - 1]!.direction === 'in') i--;
  return history.slice(i);
}

export const hasWords = (m: HistoryMessage): boolean => /[\p{L}\p{N}]{2,}/u.test(wordsOf(m));

// Words that mean the customer is shopping: choosing, pricing or about to buy a kit, bundle, battery or extra.
const SHOPPING = /\b(?:buy|buying|purchase|order(?:ing)? (?:one|it|a|the)|how much|price|prices|cost|costs|cheap|cheapest|budget|afford|recommend|which (?:kit|bundle|battery|one)|best (?:kit|bundle|battery|one)|what (?:kit|bundle|battery|should i)|kit|kits|bundle|bundles|battery|batteries|conversion|convert|motor|watt|watts|\d{3,4}\s?w|\d{2}\s?v|mph|fast|faster|speed|power|range|road legal|off ?road|wheel size|\d{2}(?:\.5)? ?(?:inch|in|")|mountain bike|mtb|link|in stock|klarna|finance|instalments?)\b|\u00a3\s?\d/i;
// Someone with a problem is not shopping, even when they name a product.
const SUPPORT = /\b(?:refund|return|broken|broke|snapped|snap|cracked|crack|bent|repair|repairs|fix|fixed|fixing|faulty|not working|stopped working|doesn'?t work|won'?t (?:turn on|charge|work)|where(?:'s| is) my|tracking|late|still (?:no|not|waiting)|complain|complaint|damaged|wrong item|error code)\b/i;

/** The customer is choosing or buying something (and is not reporting a problem). */
export function isShopping(input: Pick<DecideInput, 'history' | 'subject'>): boolean {
  const recent = input.history.filter((m) => m.direction === 'in' && hasWords(m)).slice(-3).map((m) => wordsOf(m)).join(' ');
  const text = `${input.subject ?? ''} ${recent}`.replace(/\u2019/g, "'");
  return SHOPPING.test(text) && !SUPPORT.test(text);
}

/**
 * What to search the knowledge base for: the subject and the customer's last few messages. When the
 * customer is shopping, product words are added so the product entries (price and link) are found.
 */
export function knowledgeQuery(input: DecideInput): string {
  const recent = input.history.filter((m) => m.direction === 'in' && hasWords(m)).slice(-3).map((m) => wordsOf(m).slice(0, 600));
  // What the shop last said names the product that "it" and "that one" point at.
  const lastOut = [...input.history].reverse().find((m) => m.direction === 'out' && hasWords(m));
  const base = [input.subject ?? '', ...recent, lastOut ? wordsOf(lastOut).replace(/https?:\/\/\S+/g, ' ').slice(0, 300) : ''].filter(Boolean).join('\n').trim();
  return isShopping(input) ? `${base}\nbundle kit battery price` : base;
}

// ---- never sound unsure ---------------------------------------------------------------------------

// A customer must never read that the shop does not know. Apostrophes are optional, case is ignored.
const UNSURE = /\b(?:not (?:so |too |really |100% |entirely |totally |quite )?sure|unsure|(?:i |we )?(?:don'?t|do not|dunno|didn'?t) know|dunno|no idea|(?:can'?t|cannot|can not) say|not certain|uncertain|(?:i'?m|i am|we'?re|we are) not able to|(?:i |we )?(?:can'?t|cannot|can not) help|(?:i'?m|i am|we'?re|we are) unable|beyond my|(?:i |we )?(?:don'?t|do not) have (?:any |that |the |enough |much )?(?:info|information|details)|(?:don'?t|do not) have information)\b/i;

// Talk about what the agent itself is missing (owner, 2026-12-23): "how does a customer support agent not know".
const SHRUG = /\b(?:i|we) (?:don'?t|do not) have (?:that|the|an?|any)\b[^.!?]{0,50}(?:\bon here\b|\bexact\b)|\b(?:i|we) (?:don'?t|do not) have (?:that|the|an?|any) (?:\w+ )?(?:exact|specific|detail)\w*|\bsomething (?:i|we) have\b[^.!?]{0,30}\bon here\b|\b(?:won'?t|will not|can'?t|cannot|not going to|don'?t want to|rather not) guess\b|\bdetail (?:isn'?t|is not) on here\b/i;

// The customer's own doubt is not the shop's: "send me a pic if you're not sure it is a medium" is help, not a shrug.
const CUSTOMER_DOUBT = /\b(?:if|when|in case|whether|unless)\s+(?:you(?:'re| are)|you|they(?:'re| are)|it(?:'s| is))\s+(?:still\s+)?(?:not (?:so |too |really |100% |entirely |totally |quite )?sure|unsure|not certain|uncertain|don'?t know|do not know)\b|\b(?:not sure|unsure)\b[^.!?]{0,60}\?/gi;
// The owner's line for trick requests (2026-12-20) is a firm no, not the agent being unsure.
const REFUSAL = /unfortunately we'?re unable to carry out your request/gi;
export const soundsUnsure = (text: string): boolean => {
  const t = text.replace(/[\u2018\u2019\u02bc]/g, "'").replace(REFUSAL, ' ').replace(CUSTOMER_DOUBT, ' ');
  return UNSURE.test(t) || SHRUG.test(t);
};

// The owner's two approved lines (reply playbook, rule 10 and section 11). Nothing else is used.
const TEAM_LINE = "I'm passing this to the team now so it's sorted properly, and I'll come back to you as soon as I have an update";
const CONFIDENT_HOLDING = ['Let me check that with the warehouse so I give you the right answer', TEAM_LINE];

/**
 * Small questions (owner, 2026-12-04): a missing fact, a part question or a discount push never opens an Urgent
 * item. The customer gets what the knowledge covers and the question goes on Teach me (src/pipeline/inbound.ts).
 */
export const SOFT_CATEGORIES = ['unknown_fact', 'unknown', 'product_support', 'discount_price', 'other'];
/**
 * Cards that can wait (owner, 2026-12-24: "some urgent messages are not that urgent"). They sit in their own quiet
 * list on Urgent: no push, no WhatsApp ping, not on the badge. Everything not named here needs the owner today:
 * money back, legal, safety, a complaint, an order, a fault, a buyer's budget, someone who wants a person, media nobody answered.
 */
export const CAN_WAIT = [...SOFT_CATEGORIES, 'low_confidence', 'bot_question', 'discount_code'];
export const canWait = (category: string): boolean => CAN_WAIT.includes(category);

/** When nothing of a draft can be sent: one step forward, or a warm line for someone who only says it will be later. */
export const ASK_MORE_LINE = "Can you send me a bit more detail, or a photo if that's easier? Then I can point you the right way";
export const NOTED_LINE = "No worries, just message us here whenever you're ready";
// "I have to wait 3 weeks until I can buy it", "waiting for payday", "I'll measure it later": told us, asked nothing.
const LATER = /\b(?:wait(?:ing)?|until|till|later|tomorrow|tonight|soon|not yet|pay ?day|(?:get|getting) paid|sav(?:e|ing) up|think about it|(?:next|few|couple(?: of)?|\d+) (?:days?|weeks?|months?|week|month)|when i(?:'?m| am| get| have))\b/i;
const ASKS = /\?|(?:^|[.!,\n]\s*|\b(?:and|but|so|also|hey|hi|bro|mate) )(?:how|what|whats|which|when|where|why|who|can|could|do|does|did|is|are|will|would|should|any)\b|\b(?:can|could|do|does|is|are|will|would|should) (?:i|you|u|it|this|that|these|they|the|we|there)\b|\b(?:wonder\w*|question|tell me|let me know|help)\b/i;
// "Still waiting for my order" is no "no rush".
const WAITS_ON_US = /\b(?:been waiting|waited|waiting (?:for|on) (?:my|the|it|you|a reply)|deliver\w*|parcel|arriv\w*|reply|answer)\b/i;
/** The customer only says it will be later, and asks for nothing. Anything unclear is not this. */
export const onlySaysLater = (pending: HistoryMessage[]): boolean => {
  if (pending.some((m) => m.kind !== 'text' && m.kind !== 'sticker')) return false;
  const text = pending.map((m) => m.body).join('\n').replace(/\u2019/g, "'");
  return LATER.test(text) && !ASKS.test(text) && !WAITS_ON_US.test(text) && !SUPPORT.test(text);
};
const DO_NOT_SHRUG = 'never say what you do not know or do not have. If they asked nothing, reply to what they told you in one short warm line. If they asked for a fact that is not in the knowledge, give the closest facts you do have and one useful next step, and if you must name the missing fact say it is not listed for that product';
// shortcut: English only, a promise in another language is not seen. Add words here when a non English chat needs it.
const FOLLOW_UP = /\b(?:let me (?:just )?(?:check|find out|confirm|ask|look|see (?:what|if|whether))|i(?:'| wi)?ll (?:just )?(?:check|find out|ask|confirm|get back|come back|let you know|update you|look into)|(?:i|we)(?:'| wi)?ll get (?:the|our) (?:team|warehouse|owner)|(?:get|come) back to you|(?:check|confirm)(?:ing)? (?:\w+ ){0,3}with (?:the |our )?(?:team|warehouse|owner)|pass(?:ing|ed)? (?:this|that|it) (?:on |over )?to the team|the team will|(?:is|are|it's|that's) (?:still |now |already )?with the (?:team|warehouse|owner)|(?:asked|chased|asking|chasing) the (?:team|warehouse|owner))\b/i;
/** True when a message promises that someone checks or comes back. Such a reply always opens an Urgent item, so the promise is kept. */
export const promisesFollowUp = (text: string): boolean =>
  FOLLOW_UP.test(text.replace(/[\u2018\u2019\u02bc]/g, "'")) || Object.values(HOLDING).includes(text.trim());

/**
 * True when a hand over also carries a real answer, not only "someone is checking". With a card already open the bare
 * holding line is dropped (they were told), but an answer must still go out or the customer gets silence (mystery shop round 3).
 */
export const saysMoreThanHolding = (parts: string[]): boolean =>
  parts.some((p) => p.split(/(?<=[.!?])\s+/).some((x) => x.trim().length > 24 && !promisesFollowUp(x)));

/** A confident holding line, varied a little per conversation. Plain and calm for an upset customer. */
export function confidentHoldingLine(tone: ToneProfile, seed: string): string {
  if (tone.language !== 'en') return holdingLine(tone.language);
  if (tone.mood === 'angry' || tone.mood === 'frustrated' || tone.register === 'formal') return TEAM_LINE;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return CONFIDENT_HOLDING[h % CONFIDENT_HOLDING.length]!;
}

// ---- links ----------------------------------------------------------------------------------------

const URL_RE = /\bhttps?:\/\/[^\s<>"']+|\b(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|co\.uk|uk|shop|store|me)\/[^\s<>"']*/gi;
const bareUrl = (u: string): string => u.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[.,!?)\]]+$/, '').replace(/\/+$/, '');

/** Links in a text, without the protocol, www and trailing punctuation. */
export function linksIn(text: string): string[] {
  return [...new Set((text.match(URL_RE) ?? []).map(bareUrl).filter((u) => u.includes('/') || u.includes('.')))];
}

/** Links in `text` that appear nowhere in `sources`. A link the model made up is never sent. */
export function inventedLinks(text: string, sources: string): string[] {
  const known = new Set(linksIn(sources));
  return linksIn(text).filter((u) => !known.has(u));
}

/** The first product page link in a text, as written, for the follow up and the Sales screen. */
export function productLink(text: string): string | null {
  const m = /\bhttps?:\/\/[^\s<>"']+\/products\/[^\s<>"']+/i.exec(text);
  return m ? m[0].replace(/[.,!?)\]]+$/, '') : null;
}

/**
 * The honest answer to "are you a bot", for when the model's own wording cannot be used. One short
 * line in the customer's register plus the offer of a person (voice report, section G.3).
 */
export function botLines(tone: ToneProfile, settings: Settings): string[] {
  const brand = settings.voice.brand_name || settings.store.name;
  if (tone.mood === 'angry' || tone.mood === 'frustrated') return [`Yes, this is ${brand}'s AI assistant`, "I've asked the team to take over this chat now"];
  if (tone.register === 'formal') return [`This is the ${settings.store.name} AI assistant. A member of the team can take over whenever you prefer.`];
  if (tone.register === 'neutral') return [`This is ${brand}'s AI assistant`, "The team can take over any time if you'd rather talk to a person. What can I help with?"];
  return [`This is the ${brand} AI assistant`, 'The team can jump in whenever you want a person'];
}

/**
 * Hyphenated codes that appear in what the model was shown (a lower case SKU, a part number). The
 * sanitizer keeps these exact strings intact. Plain compounds such as "26-inch" are not codes.
 */
export function protectedCodes(sources: string, parts: string[]): string[] {
  const text = parts.join('\n').toLowerCase();
  if (!text.includes('-')) return [];
  const found = new Set<string>();
  for (const m of sources.match(/(?<![\w-])[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+(?![\w-])/g) ?? []) {
    if (m.length > 40 || !m.split('-').some((seg) => /[A-Za-z]/.test(seg) && /\d/.test(seg))) continue;
    if (text.includes(m.toLowerCase())) found.add(m);
    if (found.size >= 30) break;
  }
  return [...found];
}

export interface EnforceContext {
  settings: Settings;
  input: DecideInput;
  tone: ToneProfile;
  /** Everything the model was allowed to take facts from. */
  sources: string;
  /** Today's exchange rates from pounds (src/brain/currency.ts): a converted price of a real £ figure is not invented. */
  fxRates?: Record<string, number> | null;
  /** Emoji the customer used, from the tone analysis. */
  customerEmojis?: string[];
  /**
   * false on the first pass with a real model: problems the model could fix itself are returned in
   * `retry` and the reply is left for one regeneration. true (the default): fix or escalate now.
   */
  final?: boolean;
}

/** A checked decision. `retry` lists, in plain words, what one regeneration should fix (empty on the final pass). */
export type Enforced = RawDecision & { retry: string[] };

// What to tell the model for each thing the sanitizer flags but cannot repair.
export const REGEN_HINTS: Record<string, string> = {
  not_just_x_but_y: 'drop the "not just X, it is Y" sentence and state the fact',
  ai_vocabulary: 'use plain shop words',
  address_term_not_mirrored: 'do not call the customer bro or mate, they did not',
  marked_slang: 'no dialect slang',
  laughing_at_upset_customer: 'no haha or lol, the customer is upset',
};

/** Complaints, refunds, safety and the law: the reply stays plain whatever the customer's style. */
export function seriousTopic(history: HistoryMessage[]): boolean {
  return isSeriousTopic(history.filter((m) => m.direction === 'in' && m.kind === 'text').slice(-3).map((m) => m.body).join(' '));
}

// "That moment of the clip shows a yellow tape measure but I can't read the numbers": the customer took the picture,
// so a sentence that only says what is in it, or what cannot be read in it, is left out (owner, 2026-12-24).
const PICTURE = '(?:photos?|pictures?|pics?|images?|clips?|videos?|frame of the (?:clip|video)|moment of the (?:clip|video))';
const NARRATES = new RegExp(`^(?:(?:that|this|the|your|these|those)\\s+(?:\\w+\\s+)?${PICTURE}\\s+(?:only\\s+|just\\s+)?(?:shows?|is showing|are showing)\\b|(?:i can see|i see|looks like i can see)\\b[^.?!]*\\b${PICTURE}\\b)`, 'i');
const CANNOT_READ = /\b(?:too (?:dark|blurry|blurred|small)\b[^.?!]*\b(?:read|see|tell|make)|(?:can'?t|cannot|can not|couldn'?t) (?:quite |really )?(?:read|make out) (?:the|any|what|those|your))\b/i;
const HAS_ANSWER = /\bso\b[^.?!]*\b(?:fits?|will|go|get|need|works?)\b|\b\d+\s?(?:w|ah|v)\b|\bhttps?:/i;

/** The parts without the sentences that only describe the customer's own picture. Unchanged when nothing else would be left. */
export function withoutNarration(parts: string[]): string[] {
  const kept = parts.map((p) => p.split(/(?<=[.!?])\s+/).filter((x) => {
    const s = x.replace(/[\u2018\u2019]/g, "'");
    return CANNOT_READ.test(s) || (NARRATES.test(s) && !HAS_ANSWER.test(s)) ? /\?\s*$/.test(s) : true;
  }).join(' ')).filter((p) => p.trim());
  return kept.length ? kept : parts;
}

/**
 * The owner's rules, applied in code to whatever the model (or the mock) decided. Returns the parts
 * already sanitized. Exported for tests.
 */
const BOT_ASKED = 'They asked if this is AI or a real person. The agent says nothing on that one. Answer it yourself in the chat';

// The setting "Keep helping and offer the team" (owner, 2026-12-24): no Urgent card for that question. True as it stands, and it never says no to being a bot.
export const TEAM_OFFER = 'Any time you want one of the team on this just say and they can pick it up';
const ASKED_TWICE = 'They asked a second time if this is AI or a real person. The agent offered the team the first time. Please answer them yourself';
const WANTS_PERSON = /\b(?:talk|speak|chat) (?:to|with)\b|\b(?:want|need|prefer|get me|give me|put me)\b[^.?!]{0,30}\b(?:human|person|someone)\b/i;
const asksIfBot = (m: HistoryMessage): boolean => m.direction === 'in' && m.kind === 'text' && looksLikeBotQuestion(m.body) && !WANTS_PERSON.test(m.body);

export function enforceDecision(d: RawDecision, ctx: EnforceContext): Enforced {
  const { settings, input, tone } = ctx;
  const voice = settings.voice;
  const final = ctx.final !== false;
  const out: Enforced = { ...d, parts: [...d.parts], flags: { ...d.flags }, escalate: d.escalate ? { ...d.escalate } : null, retry: [] };
  const pending = pendingInbound(input.history);
  const lastText = [...pending].reverse().find(hasWords)?.body ?? '';
  const escalate = (reason: string, category: string, question?: string) => {
    out.action = 'escalate';
    out.escalate = { question: question ?? out.escalate?.question ?? (lastText.slice(0, 1000) || 'The customer needs an answer from you'), reason, category };
  };

  // The fixed honest answer. An upset customer who asks for a person gets one: the line goes out and the owner is called.
  const useBotLines = () => {
    out.parts = botLines(tone, settings);
    if (tone.mood === 'angry' || tone.mood === 'frustrated') {
      out.parts = [out.parts.join('. ')];
      out.flags.needs_human = true;
      escalate('The customer is upset and asked for a person', 'human_request');
    }
  };

  // Opt out is too important to leave to the model alone (guard G3). One line back, nothing more.
  if (pending.some((m) => m.kind === 'text' && looksLikeOptOut(m.body))) {
    out.flags.opt_out = true;
    if (out.action === 'reply') out.parts = out.parts.slice(0, 1);
  }

  // "Are you a bot" (guard G2): spotted in code as well, so an honest answer never depends on the model noticing.
  if (pending.some((m) => m.kind === 'text' && looksLikeBotQuestion(m.body))) out.flags.asked_if_bot = true;
  if (out.flags.asked_if_bot && voice.bot_question_policy === 'escalate' && out.action !== 'escalate') {
    escalate(BOT_ASKED, 'bot_question');
    out.parts = [];
  }
  // Under that setting the agent never types what it is, asked or not (owner, 2026-12-20).
  if (voice.bot_question_policy === 'escalate' && out.parts.some(saysWhatItIs)) {
    if (!final && !out.flags.asked_if_bot) out.retry.push('do not say what you are (assistant, AI, bot, not a person): leave that out and answer what they asked');
    else {
      if (out.action === 'reply') escalate(BOT_ASKED, 'bot_question');
      out.parts = [];
    }
  }
  if (voice.bot_question_policy === 'offer_team') {
    const says = (p: string) => saysWhatItIs(p) || claimsHuman(p);
    const en = (tone.language ?? 'en') === 'en';
    const upset = tone.mood === 'angry' || tone.mood === 'frustrated';
    const asked = pending.some(asksIfBot);
    if (asked && input.history.slice(0, input.history.length - pending.length).some(asksIfBot)) {
      // Offered the team once already: the same line again would be dodging a straight question.
      escalate(ASKED_TWICE, 'bot_question');
      out.parts = [];
    } else {
      if (out.parts.some(says)) {
        if (!final) out.retry.push('do not say what you are (assistant, AI, bot, a person, not a person): leave that out and answer what they asked');
        // Only the sentence that says what it is comes out. Dropping the whole message lost the real answer with it.
        else out.parts = out.parts.map((p) => p.split(/(?<=[.!?])\s+/).filter((x) => !says(x)).join(' ')).filter(Boolean);
      }
      const onlyForThis = out.action === 'escalate' && !upset && ['human_request', 'bot_question'].includes(out.escalate?.category ?? '');
      if (asked && (onlyForThis || out.action === 'ignore')) {
        out.action = 'reply';
        out.escalate = null;
        out.parts = out.parts.filter((p) => !promisesFollowUp(p));   // nobody is told, so nothing may be promised
      }
      if (asked && out.action === 'reply') {
        if (en && !/\bteam\b/i.test(out.parts.join(' '))) out.parts = [TEAM_OFFER, ...out.parts].slice(0, 3);
        else if (!out.parts.length) { if (final) out.parts = [TEAM_OFFER]; else out.retry.push('write the reply in their language: one of the team can pick the chat up any time they want, then carry on helping'); }
        if (pending.every(asksIfBot)) { out.flags.needs_human = false; out.confidence = Math.max(out.confidence, 0.9); }
      }
    }
  }
  if (out.flags.asked_if_bot && voice.bot_question_policy === 'honest_short' && out.action === 'reply' && !admitsAssistant(out.parts.join(' '))) {
    if (!final) out.retry.push(`the customer asked if this is a bot: say yes honestly in a few words (this is the ${voice.brand_name} assistant), then carry on`);
    else if (tone.language === 'en') useBotLines();
    else { out.flags.needs_human = true; escalate('The customer asked whether they are talking to a bot', 'bot_question'); out.parts = []; }
  }

  // Never claim to be human, whatever the model wrote.
  if (out.parts.some(claimsHuman)) {
    out.parts = out.parts.filter((p) => !claimsHuman(p));
    out.note = `${out.note} (removed a line that claimed to be human)`.trim();
    if (!out.parts.length && out.action === 'reply') {
      if (!final) {
        out.retry.push('never say or imply that a person is typing, and never deny being automated');
      } else if (out.flags.asked_if_bot && voice.bot_question_policy === 'honest_short' && tone.language === 'en') {
        useBotLines();
      } else {
        out.flags.needs_human = true;
        escalate('The draft claimed to be a person, which is not allowed', 'bot_question');
      }
    }
  }

  // Never say that sponsors or creators get discount codes (owner rule). The sentence is taken out on
  // the last pass, and the model is asked to rewrite on the first.
  // A creator asking for their own code or to be sponsored is the code flow: the agent may talk about their code then.
  const creatorAsked = /\b(sponsor\w*|creators?|affiliates?|influencers?|ambassadors?|my (own )?code|code for my|partner\w*|collab\w*|(do|make|film|post) (some )?(ads|videos|content|clips) for you|promote (you|your)|follow\w* (me |us )?back|free (?!delivery|shipping|postage|returns?)[^.?!]{0,30}\b(kit|bundle|bike|battery|product|stuff|sample)s?)\b/i
    .test(input.history.filter((m) => m.direction === 'in').slice(-4).map((m) => m.body).join(' '));
  if (!creatorAsked && out.action !== 'ignore' && out.parts.some((x) => sponsorCodeClaim(x))) {
    if (!final) out.retry.push('never say that sponsors, riders or creators get discount codes, and never mention a sponsorship offer');
    out.parts = out.parts.map(withoutSponsorCodeClaim).filter((x) => x.trim());
    out.note = `${out.note} (removed a line saying sponsors get discount codes)`.trim();
    if (!out.parts.length && out.action === 'reply' && final) escalate('The draft said sponsors get discount codes, which the owner does not allow', 'discount_price');
  }

  if (out.parts.length && input.history.some((m) => m.direction === 'in' && (m.kind === 'image' || m.kind === 'video'))) out.parts = withoutNarration(out.parts);

  // Never promise a refund or a return (owner rule): the sentence comes out and the chat goes to the owner.
  if (out.action !== 'ignore' && out.parts.some((x) => promisesRefund(x))) {
    if (!final) out.retry.push('never promise a refund, a return or a replacement: say you are passing it to the team');
    out.parts = out.parts.map(withoutRefundPromise).filter((x) => x.trim());
    out.note = `${out.note} (removed a line that promised a refund or a return)`.trim();
    if (final && out.action === 'reply') escalate('The draft promised a refund or a return, which only the owner may do', 'refund_return');
  }

  // Never sound unsure (owner rule). First the model gets one rewrite. After that a question becomes a missing fact:
  // the sure sentences are kept below and the question goes on Teach me.
  if (out.action === 'reply' && out.parts.some(soundsUnsure)) {
    if (!final) out.retry.push(DO_NOT_SHRUG);
    else {
      out.note = `${out.note} (the draft sounded unsure, that part was taken out)`.trim();
      out.action = 'escalate';
      out.confidence = Math.max(out.confidence, 0.9);
      out.escalate = {
        question: out.escalate?.question || lastText.slice(0, 1000) || 'The customer needs an answer from you',
        reason: 'The agent did not know this one. Your answer is saved so it knows next time.',
        category: out.escalate?.category && out.escalate.category !== 'low_confidence' ? out.escalate.category : 'unknown_fact',
      };
    }
  }

  // Links come from the knowledge or the chat only. That sentence comes out below, the rest is sent and the question
  // goes on Teach me: one made up detail no longer parks a whole reply and leaves a buyer waiting (owner, 2026-12-24).
  if (out.action === 'reply') {
    const madeUp = inventedLinks(out.parts.join(' '), ctx.sources);
    // Never invent facts: a figure in the reply but nowhere in the knowledge, the notes or the conversation was made up.
    const invented = withoutConversions(unsupportedNumbers(out.parts.join(' '), ctx.sources), out.parts.join(' '), ctx.sources, ctx.fxRates);
    const bad = [...madeUp, ...invented].slice(0, 5).join(', ');
    if (bad) {
      out.note = `${out.note} (not found in the knowledge, taken out: ${bad})`.trim();
      out.action = 'escalate';
      out.confidence = Math.max(out.confidence, 0.9);
      out.escalate = { question: lastText.slice(0, 1000) || 'Please check this answer', category: 'unknown_fact', reason: `The agent wanted to say something that is not in the knowledge (${bad}). Your answer is saved so it knows next time.` };
    }
  }

  if (out.action === 'escalate') {
    // parts is the holding line, or the part of the answer the knowledge covers followed by the holding line.
    // Every sentence the model wrote is kept when it passes what a reply must pass: figures and links from the
    // knowledge or the chat, sure of itself. One bad sentence never takes the rest of the message with it.
    const sure = (p: string) => !soundsUnsure(p) && !claimsHuman(p)
      && withoutConversions(unsupportedNumbers(p, ctx.sources), p, ctx.sources, ctx.fxRates).length === 0 && inventedLinks(p, ctx.sources).length === 0;
    const list = out.parts.filter((p) => p.trim());
    const soft = tone.language === 'en' && SOFT_CATEGORIES.includes(out.escalate?.category ?? '');
    let kept = list.map((p) => (sure(p) ? p : p.split(/(?<=[.!?])\s+/).filter(sure).join(' '))).filter(Boolean);
    if (kept.join(' ') !== list.join(' ')) {
      if (!final && SOFT_CATEGORIES.includes(out.escalate?.category ?? '')) out.retry.push(DO_NOT_SHRUG, 'use only figures and links from the knowledge or the chat. A total is fine when the same message shows the price and the delivery it is made of');
      // "Thanks, got it." on its own is no answer, and neither is "Do you want to go with it?" once the "it" was taken out.
      const left = kept.join(' ').split(/(?<=[.!?])\s+/).filter(Boolean);
      if ((kept.join(' ').split(/\s+/).length < 5 || left.every((x) => /\?$/.test(x) && /\b(?:it|that|one)\b/i.test(x))) && !kept.some(promisesFollowUp)) kept = [];
    }
    // No parts at all is deliberate (a lone photo or voice note goes to the owner without a word): it stays silent.
    if (!kept.length && list.length) {
      const upset = tone.mood === 'angry' || tone.mood === 'frustrated';
      const later = onlySaysLater(pending);
      // Asked for more detail before in this chat and still no answer: the owner gets it, never the same line twice.
      const again = input.history.some((m) => m.direction === 'out' && m.body.includes(ASK_MORE_LINE));
      kept = [!soft || upset || (again && !later) ? confidentHoldingLine(tone, lastText) : later ? NOTED_LINE : ASK_MORE_LINE];
      // They only told us something: nothing to teach and nothing for the owner.
      if (kept[0] === NOTED_LINE) { out.action = 'reply'; out.escalate = null; }
    }
    out.parts = kept;
    if (!voice.holding_reply && out.action === 'escalate') out.parts = [];
  }
  if (out.action === 'ignore') out.parts = [];

  const style: StyleContext = {
    voice, tone, channel: input.channel, asked_if_bot: out.flags.asked_if_bot, serious: seriousTopic(input.history), customer_emojis: ctx.customerEmojis,
    protect: protectedCodes(ctx.sources, out.parts),
  };
  const hadText = out.parts.some((p) => p.trim());
  const clean = sanitizeDetailed(out.parts, style);
  out.parts = [...new Set(clean.parts)];
  if (!final && out.action === 'reply') {
    for (const flag of clean.flags.regen) out.retry.push(REGEN_HINTS[flag] ?? flag.replace(/_/g, ' '));
    if (clean.flags.overflow && clean.flags.dropped.length) out.retry.push(`too long, this had to be cut: "${clean.flags.dropped.join(' ').slice(0, 300)}"`);
    if (clean.flags.blocked) out.retry.push('never say or imply that a person is typing, and never deny being automated');
    if (hadText && !out.parts.length) out.retry.push('the whole reply was stock phrases with no content: answer the question itself');
  }
  // The sanitizer has its own, wider check for text that claims a person is typing. It never rewrites
  // such text, it only reports it, so it must not be sent.
  // The same goes for a broken hard rule, which should be impossible and is treated as a bug: never queue it.
  const withheld = clean.flags.blocked ?? (clean.violations.length ? `style check failed: ${clean.violations.join(', ')}` : null);
  if (withheld && out.parts.length) {
    out.parts = [];
    out.flags.needs_human = true;
    out.note = `${out.note} (draft withheld: ${withheld.replace(/_/g, ' ')})`.trim();
    if (out.action === 'reply') escalate(clean.flags.blocked ? 'The draft claimed to be a person, which is not allowed' : 'The draft broke a writing rule that code could not repair', clean.flags.blocked ? 'bot_question' : 'other');
  }
  if (clean.flags.regen.length) out.note = `${out.note} (reads machine written: ${clean.flags.regen.join(', ').replace(/_/g, ' ')})`.trim();
  if (out.action === 'reply' && out.parts.length === 0) {
    out.flags.needs_human = true;
    escalate('The draft was empty after the style rules were applied', 'other');
  }
  // A customer abroad always sees the price in their currency and the speed in km/h (src/brain/currency.ts).
  if (out.parts.length) out.parts = out.parts.map((p) => localise(p, input.contact_phone, ctx.fxRates));
  out.sales = checkSales(out, tone);
  return out;
}

/** The sales read, kept honest: an upset customer or a complaint is never a lead, and a reply with a product link is at least interested. */
function checkSales(d: RawDecision, tone: ToneProfile): RawDecision['sales'] {
  const read = d.sales ?? null;
  const upset = tone.mood === 'angry' || tone.mood === 'frustrated';
  const complaint = d.action === 'escalate' && ['complaint', 'refund_return', 'order_status', 'technical_fault', 'safety', 'legal', 'product_support'].includes(d.escalate?.category ?? '');
  if (upset || (complaint && read?.stage !== 'ready')) return { stage: 'support', product: read?.product ?? null };
  if (!read) return null;
  if (read.stage === 'browsing' && productLink(d.parts.join(' '))) return { ...read, stage: 'interested' };
  return read;
}


// "Codes are only for our sponsored riders", "creators get a discount code" and the like.
const SPONSOR = String.raw`(?:sponsor(?:ed|s|ship)?|creators?|riders?|affiliates?|influencers?|ambassadors?)`;
const CODE = String.raw`(?:discount|promo|coupon|creator|affiliate)?\s*codes?|discounts?|% off|£\d+ off`;
const SPONSOR_CODE = new RegExp(String.raw`\b${SPONSOR}\b[^.!?\n]{0,60}\b(?:${CODE})|\b(?:${CODE})\b[^.!?\n]{0,60}\b${SPONSOR}\b`, 'i');
export const sponsorCodeClaim = (text: string): boolean => SPONSOR_CODE.test(text);
export function withoutSponsorCodeClaim(text: string): string {
  return text.split(/(?<=[.!?])\s+/).filter((x) => !sponsorCodeClaim(x)).join(' ').trim();
}


/**
 * Totals of £ figures the reply itself names and the sources hold: price plus delivery, and either of those less the
 * £30 of ACX27. A bundle or battery price from the sources less that £30 also counts when it is not in the reply.
 * Code checks the sum, so a buyer who asks "how much all in" gets one number and a wrong one never goes out.
 */
export function checkedTotals(text: string, known: string[], sources = ''): string[] {
  const p = [...new Set(known.map(Number))];
  const sums = p.flatMap((a, i) => p.slice(i + 1).map((b) => a + b));
  const prices = () => [...sources.matchAll(/£\s?(\d[\d,]*(?:\.\d+)?)/g)].map((m) => Number(m[1]!.replace(/,/g, ''))).filter((n) => n >= 200);
  const all = /\bACX27\b/i.test(text) ? [...sums, ...[...p, ...sums, ...prices()].map((n) => n - 30)] : sums;
  return all.map((n) => String(Math.round(n * 100) / 100));
}

/**
 * Numbers that are only a currency conversion of a £ price in the same reply which the sources do hold
 * ("£719 (about €856)"): not invented. Within 2% of the price times today's rate for any currency.
 */
export function withoutConversions(invented: string[], text: string, sources: string, rates?: Record<string, number> | null): string[] {
  if (!invented.length) return invented;
  const pounds = [...text.matchAll(/£\s?(\d[\d,]*(?:\.\d+)?)/g)].map((m) => m[1]!.replace(/,/g, '')).filter((n) => new RegExp(`£\\s?${n.replace('.', '\\.')}\\b`).test(sources.replace(/,(?=\d{3})/g, '')));
  const totals = checkedTotals(text, pounds, sources);
  invented = invented.filter((n) => !totals.includes(String(Number(n))) || !new RegExp(`£\\s?${n.replace('.', '\\.')}(?![\\d.]\\d|\\d)`).test(text.replace(/,(?=\d{3})/g, '')));
  if (!rates) return invented;
  // Only totals the reply names: a converted figure must belong to a price the customer can read next to it.
  const named = totals.filter((n) => new RegExp(`£\\s?${n.replace('.', '\\.')}(?!\\d)`).test(text.replace(/,(?=\d{3})/g, '')));
  const values = [...pounds, ...named].flatMap((p) => Object.values(rates).filter((r) => typeof r === 'number' && r > 0).map((r) => Number(p) * r));
  return invented.filter((n) => { const v = Number(n); return !(v > 0 && values.some((x) => Math.abs(v - x) <= x * 0.02 + 1)); });
}


// "We'll refund you", "your refund has been approved", "yes, you can return it" and the like.
const REFUND_PROMISE = /\b(?:we(?:'ll| will| can| have)|i(?:'ll| will| can| have)|you(?:'ll| will))\s+(?:\w+\s+){0,3}?(?:refund|issue (?:a|your) refund|get (?:a|your)(?: full)? refund|receive (?:a|your)(?: full)? refund|accept (?:the|your) return|take (?:it|them|the \w+) back|send (?:you )?a replacement|replace (?:it|them))\b|\byour (?:refund|return) (?:is|has been|will be|was)\b|\b(?:refund|return) (?:is|has been) (?:approved|accepted|confirmed|processed|sorted)\b|\byes,? you can (?:return|get a refund|send it back)\b/i;
export const promisesRefund = (text: string): boolean => REFUND_PROMISE.test(text.replace(/[’‘]/g, "'"));
export function withoutRefundPromise(text: string): string {
  return text.split(/(?<=[.!?])\s+/).filter((x) => !promisesRefund(x)).join(' ').trim();
}

/**
 * A refund demand, a chargeback, a bank or card dispute, or a legal threat (owner, 2026-12-07): the agent never
 * answers these. A question about the returns policy before buying does not match: the brain sorts that one.
 */
const MONEY_BACK = /\b(charge\s?back|dispute|trading standards|small claims|ombudsman|solicitor|lawyer|legal action|take (?:you|this) to court|sue you|report(?:ing)? you|paypal (?:claim|case)|scammed|scammers?|fraudulent|fraudsters?|action fraud)\b|\b(?:go(?:ing)?|went|gone|speak(?:ing)?|spoke|talk(?:ing)?|contact(?:ing|ed)?|call(?:ing|ed)?|ring(?:ing)?|rang|tell(?:ing)?|told|claim(?:ing)?|report(?:ing|ed)?(?: (?:you|this|it))?)\s+(?:it\s+)?(?:to\s+|with\s+|through\s+|via\s+)?(?:my|the) (?:bank|card (?:company|provider))\b|\b(?:this is|that'?s|it'?s|you(?:'re| are)|been|what|such|total|absolute|complete|fucking|bloody)\s+(?:a\s+|an\s+)?(?:\w+\s+)?(?:scam|fraud)\b|\b(?:want|need|give|get|send|process|issue|request|demand|expect|asking for|waiting (?:for|on))\b.{0,30}\b(?:refund|money back)\b|\b(?:refund|money back)\b.{0,12}\b(?:me|now|please|asap|today|immediately|or else|or i)\b|\bwhere(?:'?s| is) my (?:refund|money)\b|\brefund(?:ed)?\b.{0,25}\b(?:not|never|still|hasn'?t|havent|haven'?t)\b/i;
// Someone still deciding, not someone who wants money back: "if it doesn't fit can I get a refund", "what's your refund
// policy", "I got scammed before". These went to the owner in silence and the buyer heard nothing (found 2026-12-24).
const STILL_DECIDING = new RegExp([
  String.raw`\bif\b[^.!?\n]{0,50}\b(?:fit|work|suit|like|compatible)\w*[^.!?\n]{0,30}\b(?:can|could|do|will|would) (?:i|you|u|we)\b[^.!?\n]{0,30}\b(?:refund|money back)\b`,
  String.raw`\b(?:can|could|do|will|would) (?:i|you|u|we)\b[^.!?\n]{0,30}\b(?:refund|money back)\b[^.!?\n]{0,15}\bif\b[^.!?\n]{0,50}\b(?:fit|work|suit|like|compatible)\w*`,
  String.raw`\b(?:refund|returns?|money back) (?:policy|guarantee)\b`,
  String.raw`\bdo (?:you|u) (?:guys )?(?:do|offer|give|accept)\b[^.!?\n]{0,10}\b(?:refunds|returns)\b`,
  String.raw`\bscammed (?:before|once|last (?:year|time|month)|in the past|(?:by|on|off) (?:another|some|other|a different|facebook|fb|insta\w*|ebay|amazon|temu|ali\w*|tiktok|gumtree|vinted))\b`,
  String.raw`\b(?:not|don'?t|dont)\b[^.!?\n]{0,25}\b(?:get|be|getting|being) scammed\b`,
  // Somebody trying to buy or checking we are safe (rules audit 2026-12-28): a bank that blocked the payment, paying by bank,
  // "I'll call my bank to raise my limit", "do I get a refund if it never arrives", "loads of scammers about, are you legit".
  String.raw`\b(?:bank|card)\b[^.!?\n]{0,25}\b(?:block|declin|stopp|flag|reject)\w*[^.!?\n]{0,40}`,
  String.raw`\b(?:block|declin|flag|reject)\w*\b[^.!?\n]{0,30}\bby (?:my|the) bank\b`,
  String.raw`\b(?:call|ring|speak to|talk to|contact|tell)\w*\s+(?:my|the) bank\b[^.!?\n]{0,50}\b(?:limit|unblock|approve|allow|authori[sz]e|let it|then)\b`,
  String.raw`\bif\b[^.!?\n]{0,50}\b(?:faulty|broken|breaks?|damaged|arrives?|turns? up|shows? up|lost|wrong|goes wrong|stops working)\b[^.!?\n]{0,30}\b(?:can|could|do|will|would) (?:i|you|u|we)\b[^.!?\n]{0,30}\b(?:refund|money back)\b`,
  String.raw`\b(?:can|could|do|will|would) (?:i|you|u|we)\b[^.!?\n]{0,30}\b(?:refund|money back)\b[^.!?\n]{0,15}\bif\b[^.!?\n]{0,60}`,
  String.raw`\b(?:loads|lots|so many|full|plenty) of scammers\b|\bscammers?\b[^.!?\n]{0,40}\b(?:legit|real|trust\w*|safe|genuine)\b|\b(?:legit|real|genuine)\b[^.!?\n]{0,30}\bscammers?\b`,
  String.raw`\b(?:don'?t|dont|do not|not) (?:want|wanna|going|gonna|trying|looking)(?: to)? (?:dispute|charge\s?back|complain)\b`,
].join('|'), 'gi');
export const asksMoneyBack = (text: string): boolean => MONEY_BACK.test(text.replace(/[\u2019\u2018]/g, "'").replace(STILL_DECIDING, ' '));
