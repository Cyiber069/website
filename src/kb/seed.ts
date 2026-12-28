// The starter knowledge exported from the store (seed/knowledge) is bundled into the Worker and
// loaded into D1 the first time the knowledge base is used. After that the owner's copy in D1 is
// the truth: editing or deleting a seeded document is never undone by a deploy.
import type { Env } from '../types';
import { all, one, run, stmt } from '../lib/db';
import gapsJson from '../../seed/knowledge/gaps.json';
import indexJson from '../../seed/knowledge/index.json';
import pagesMd from '../../seed/knowledge/pages.md';
import policiesMd from '../../seed/knowledge/policies.md';
import productsMd from '../../seed/knowledge/products.md';
import storeFactsMd from '../../seed/knowledge/store-facts.md';
import playbookMd from '../../seed/knowledge/reply-playbook.md';
import ownerRulesMd from '../../seed/knowledge/owner-rules.md';
import { splitSections } from './chunk';
import { PRODUCT_PICKER_ID, PRODUCT_PICKER_TITLE, buildProductPicker } from './picker';
import { type IngestInput, ingestBulk } from './docs';

import { setGaps, type KbGap } from './gaps';

interface SeedEntry { id: string; title: string; file: string; category: string; source_url: string; pinned: boolean }

const FILES: Record<string, string> = {
  'store-facts.md': storeFactsMd, 'products.md': productsMd, 'policies.md': policiesMd, 'pages.md': pagesMd,
};

const slug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export { getGaps, setGaps, type KbGap } from './gaps';

async function seed(env: Env): Promise<void> {
  const docs: IngestInput[] = [];
  for (const entry of indexJson as SeedEntry[]) {
    const text = FILES[entry.file];
    if (!text) continue;
    if (entry.pinned) {
      // Short, always needed facts stay one document so they can be given to the brain in full.
      docs.push({ id: `seed_${entry.id}`, title: entry.title, content: text, category: entry.category, source: 'seed', source_ref: entry.source_url, pinned: true });
      continue;
    }
    // The big files hold one "## " section per product, policy or page. Each becomes its own
    // document so the owner can read, correct or switch off one product without touching the rest.
    const { intro, sections } = splitSections(text);
    if (intro) docs.push({ id: `seed_${entry.id}_notes`, title: `${entry.title}: notes`, content: intro, category: entry.category, source: 'seed', source_ref: entry.source_url });
    const used = new Set<string>();
    for (const section of sections) {
      let id = `seed_${entry.id}_${slug(section.title)}`;
      while (used.has(id)) id += '_2';
      used.add(id);
      const url = /^- URL: (https?:\/\/\S+)/m.exec(section.content)?.[1] ?? `${entry.source_url}#${slug(section.title)}`;
      docs.push({ id, title: section.title, content: section.content, category: entry.category, source: 'seed', source_ref: url });
    }
  }
  // A handful of batches in total: the free plan allows 50 database queries per request.
  await ingestBulk(env, docs.map((input) => ({ input })));
  await setGaps(env, gapsJson as KbGap[]);
}

// Seed notes added after the first release. Each is inserted once, also into a knowledge base that
// was seeded before it existed, unless a document with the same title is already there. A state
// flag per note means a note the owner deleted is never put back.
// Replaces the old creator note, which explained creator codes as if the agent could tell customers about them.
const CREATOR_NOTE = `The sponsorship offer (answer it yourself, straight away, never hand it to the team):
Yes, we do offer a sponsorship! You get a custom £20 code of your choice for your followers, 5% commission on every bundle sold through it, and £20 for every video that hits 15K views. Just add our link to your bio and tag us in your clips. What would you like your code to be?
When they say what code they want (3 to 30 long, no spaces: letters, numbers and symbols like @ _ - are fine), the shop's code rules make it and send the message that it is live. Never tell anyone a code is live yourself. Someone who already has a code and asks to change it gets a new one the same way, and the old one stays live.
How they get paid: by bank transfer, straight into their bank account. Once their code makes a sale we ask for their bank details and send the money directly to their bank. Revolut, Monzo and the like are bank accounts, so they are fine. Say this in one or two short sentences when they ask how they get paid, and never ask for bank details before a sale.
Only someone who asks about a sponsorship, working with us or their own code gets this offer. Someone who only asks for a discount for themselves is not told about it.`;

const LATER_NOTES: (IngestInput & { id: string; flag: string; replace?: boolean })[] = [
  {
    // The owner's rules and the settled contradictions between the playbook and the store. Pinned, source note: wins over everything.
    id: 'seed_owner_rules', flag: 'kb_seed_owner_rules_v48', replace: true, title: 'Owner rules and corrections',
    content: ownerRulesMd.replace(/^# .*\n+/, '').trim(), category: 'faq', source: 'note', source_ref: 'https://acxebikes.com/', pinned: true,
  },
  {
    // The owner's reply playbook: speeds, ranges, fitting, delivery, discounts and what to hand over. Pinned: always given in full.
    id: 'seed_reply_playbook', flag: 'kb_seed_reply_playbook_v28', replace: true, title: 'Reply playbook (from the owner)',
    content: playbookMd.replace(/^# .*\n+/, '').trim(), category: 'faq', source: 'seed', source_ref: 'https://acxebikes.com/', pinned: true,
  },
  {
    id: 'seed_creator_sponsorship', flag: 'kb_seed_creator_sponsorship_v10', replace: true, title: 'Creator sponsorship and discount codes',
    content: CREATOR_NOTE, category: 'faq', source: 'note', source_ref: 'https://acxebikes.com/',
  },
  {
    // Given in full to the brain when a customer is shopping (src/brain/decide.ts), so recommendations carry real links.
    id: PRODUCT_PICKER_ID, flag: 'kb_seed_product_picker', title: PRODUCT_PICKER_TITLE,
    content: buildProductPicker(productsMd), category: 'products', source: 'seed', source_ref: 'https://acxebikes.com/collections/all',
  },
];

async function addLaterNotes(env: Env): Promise<void> {
  const db = env.DB;
  // A handful of queries for all notes together, whatever their number: this runs on the first request
  // of every fresh Worker and the free plan allows 50 queries per request.
  const keys = LATER_NOTES.map((n) => `state:${n.flag}`);
  const have = new Set((await all<{ key: string }>(db, `SELECT key FROM settings WHERE key IN (${keys.map(() => '?').join(', ')})`, ...keys)).map((r) => r.key));
  const missing = LATER_NOTES.filter((n) => !have.has(`state:${n.flag}`));
  if (!missing.length) return;
  // Claim them all in one batch: another isolate doing the same claims none twice.
  const now = Date.now();
  const res = await db.batch(missing.map((n) => stmt(db, 'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING', `state:${n.flag}`, JSON.stringify({ at: now }), now)));
  const claimed = missing.filter((_, i) => (res[i]?.meta?.changes ?? 0) > 0);
  if (!claimed.length) return;
  // A note marked replace overwrites its earlier version (same id) once per new flag: a corrected playbook.
  // Any other note is added only when no document with its id or title is there (the owner may have deleted it).
  const plain = claimed.filter((n) => !n.replace);
  const taken = plain.length
    ? await all<{ id: string; t: string }>(db, `SELECT id, lower(title) AS t FROM kb_docs WHERE id IN (${plain.map(() => '?').join(', ')}) OR lower(title) IN (${plain.map(() => 'lower(?)').join(', ')})`, ...plain.map((n) => n.id), ...plain.map((n) => n.title))
    : [];
  const todo = claimed.filter((n) => n.replace || !taken.some((d) => d.id === n.id || d.t === n.title.toLowerCase()));
  if (!todo.length) return;
  try {
    await ingestBulk(env, todo.map(({ flag: _flag, replace: _replace, ...input }) => ({ input })));
  } catch (err) {
    await db.batch(todo.map((n) => stmt(db, 'DELETE FROM settings WHERE key = ?', `state:${n.flag}`))).catch(() => undefined);
    throw err;
  }
}

let seeded: Promise<void> | null = null;

async function seedOnce(env: Env): Promise<void> {
  const db = env.DB;
  if (await one<{ key: string }>(db, `SELECT key FROM settings WHERE key = 'state:kb_seeded'`)) return;
  // Claim the flag first: two requests arriving together must not both load the files.
  const claimed = await run(db, `INSERT INTO settings (key, value, updated_at) VALUES ('state:kb_seeded', ?, ?) ON CONFLICT(key) DO NOTHING`, JSON.stringify({ at: Date.now() }), Date.now());
  if (!claimed) return;
  const has = await one<{ id: string }>(db, 'SELECT id FROM kb_docs LIMIT 1');
  if (has) return; // the owner already added knowledge by hand: leave it alone
  try {
    await seed(env);
  } catch (err) {
    await run(db, `DELETE FROM settings WHERE key = 'state:kb_seeded'`);
    throw err;
  }
}

/** Load the bundled starter knowledge if this database has never had any. Cheap to call on every request. */
export function ensureSeeded(env: Env): Promise<void> {
  if (!seeded) seeded = seedOnce(env).then(() => addLaterNotes(env)).catch((err) => { seeded = null; throw err; });
  return seeded;
}
