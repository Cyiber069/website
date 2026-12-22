// The guides from open GitHub projects: brought to the laptop as files, never run, and searched here so they cost nothing until one is read.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { parseNote, words as wordsOf } from './memory.mjs';

/** The projects he starts with, each at the version that was read and checked. Free to use, and about 370 MB to fetch. The small ones first. */
export const LIBRARY = [
  ['artemnovitckii/content-skills', '1c6e909c975b15d80f6ffcb0e2b60904b7da6656'],
  ['Jakeschincariol/founder-skill', 'fd9385b0cfe1b96bebce3898fbd506d73eff5a9d'],
  ['nidhinjs/prompt-master', 'b9f82f6173b93bc6a2663c131262aa49150ca045'],
  ['Jakeschincariol/instagram-agent-skill', 'd03c56bb598be770c60b201f94237e5d1a4268a6'],
  ['blader/humanizer', '772ddef05eaca885ea74a24eb3ff56c96a200a3b'],
  ['AgriciDaniel/claude-youtube', '6b4b9d94c3b2c0f07058610a7d241fb2cea53c1e'],
  ['CosmoBlk/email-marketing-bible', '09467c2c45772a8c45341d75011ddfc780094c38'],
  ['emilkowalski/skills', '82d613b20ae1ef6e8c1951232d8f8edabf784f95'],
  ['avectats7/copy-that-sells', 'b262f303461809e07b9e43b18ef300b9dac80deb'],
  ['Jakeschincariol/ecom-skill', '464775ec58a680809334b61491b26b1bd4c99a42'],
  ['vyralcontent/content-skills', '349e495d97029a3e6303a7510e3f39c73f36d8fe'],
  ['smixs/visual-skills', 'df65a20f68f46ec36314a0b77fbf446da86b1f23'],
  ['mattpocock/skills', '6634aff3416b6cd9cc6ac825ab68349096ff35eb'],
  ['coreyhaines31/makerskills', 'd1ca17e61d017b2c68570e7b5261546efcda88d2'],
  ['wuwangzhang1216/DirectorSKILL', 'c65ae0d14457053efb1e354c7e7f7e120d97fad1'],
  ['adkit/ads-skills', '0a44b18a8c3966e33c7baac7bd50bf22761df9a1'],
  ['anthropics/financial-services', '18162e3e891fc005e5e44523e392e73a1a202da8'],
  ['iart-ai/motion-skills', 'eaa73411fc299ef205c89ada88f0d74f018378d1'],
  ['40RTY-ai/shopify-admin-skills', 'e37c56e0b3426a5b7a7b2e7c3ae378cf4fec85df'],
  ['boringmarketer/boring-marketing-skills', 'bd5aaedab44368d76326d98d488697158b886679'],
  ['anthropics/claude-for-legal', '4a6c651889c97cc9140580363c73e0eb17379c2b'],
  ['czlonkowski/n8n-skills', 'f370a6c7085e52ed9749c53820ff495584ecfbf2'],
  ['AgriciDaniel/claude-ads', 'c2b4bd3f2194a4d8de8b9f015d9806b0cb71f9e8'],
  ['VoltAgent/awesome-design-md', '990a5dcc995de6690a4af28ad65c2cad0b2eb475'],
  ['dgtldept/claude-marketing', 'eda04b5b19f3631df1660345aa24ff49dd709651'],
  ['RefoundAI/lenny-skills', '13598cc54e09399bc1bc1398b0fca284110efb2f'],
  ['anthropics/knowledge-work-plugins', 'cda82fc853026cda5cfac488ea6d931cf5c89859'],
  ['ZeroLu/awesome-gpt-image', 'ca3f86f0c03306314a9de17f1503f82d2578e23a'],
  ['coreyhaines31/marketingskills', '52e78c716af775e50b80f72025413872aa0b09b5'],
  ['AgriciDaniel/claude-seo', 'f599db7b1f4dbc3208ae0991792fc4b52181290a'],
  ['Shopify/Shopify-AI-Toolkit', 'edc77e437888c56fb9960f862858792056c8d196'],
  ['tjboudreaux/cc-thinking-skills', '7b8fece345dfaa11773be7152ccd194589cb5437'],
  ['anthropics/skills', '719bc4d770751e89b8937629f83a2f87bcdef070'],
  ['wondelai/skills', 'a060189f9381540537d899f44761ed08e5e7fa53'],
  ['nextlevelbuilder/ui-ux-pro-max-skill', '9e49c6c9fe950f558a5f0806ad02ff81a6f61227'],
  ['LearnPrompt/awesome-seedance', '3d3255dabc385d840bbcae7328b0d659a621e8d6'],
  ['Jakeschincariol/youtube-agent-skill', 'a2feb2104981a375ffd4f87ee04f4f5344ac43c6'],
  ['social-media-skills/skills', 'f28cef2b7067ec64e79c9d85421c022c06659e03'],
  ['charlesdove977/UGC-Factory', 'ee59beb975d5488d4d73f0c9bae8a91785dc4cb9'],
  ['Melvynx/video-agent-skills', '537c354e2429210a93b0dba8128624556362465a'],
  ['artemnovitckii/claude-animation-skills', 'e225238a715e5533c0c8f1579eb159a2b849760a'],
  ['charlie947/motion-graphics-skills', '229022ebca76972e119e36ada23a1648d51665ab'],
  ['haidrrrry/claude-remotion-skill', 'f76b998b8835f4f5a89e2485b531497dffc0c407'],
  ['kunchenguid/reav', '47d114553590e635e307c5e730adf52bfeeb77f6'],
  ['motiful/product-shots', '063c508b0b7f4db5cda89f10bdf20df25026dfc5'],
  ['Nutlope/hallmark', '04977e15f3dfd6ee4b74c887dac3eb52665d6c92'],
];
/** Pages that are no guide: tests, other languages, what is about the project itself, and standing orders for other programs. */
const SKIP = /(^|\/)(tests?|evals?|fixtures|node_modules|i18n|locales?|translations?|[a-z-]*workspace|deprecated-copy|dist|outputs|\.[^/]+)(\/|$)|(changelog|contributing|code_of_conduct|security|releasing|license|agents|claude|gemini|install|release-notes)[^/]*\.mdx?$|[._-](zh|ja|ru|vi|es|de|fr|pt|ko|ar|it|tr|id|cn)([-_][a-z]+)?\.mdx?$/i;

export function library(REPOS) {
  /** One project as a folder, from the packed files, so no git is needed. commit: one of ours, and only its pages are kept. */
  async function get(repo, commit) {
    const m = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repo.trim());
    if (!m || [m[1], m[2]].some((p) => /^\.+$/.test(p))) throw new Error('Give it as owner/name.');
    const dir = join(REPOS, `${m[1]}__${m[2]}`), tmp = mkdtempSync(join(tmpdir(), 'jarvis-'));
    try {
      const res = await fetch(`https://codeload.github.com/${m[1]}/${m[2]}/tar.gz/${commit ?? 'HEAD'}`, { signal: AbortSignal.timeout(300_000) });
      if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${m[1]}/${m[2]}.`);
      await pipeline(res.body, createWriteStream(join(tmp, 'r.tgz')));
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      await new Promise((ok, no) => execFile('tar', ['-xzf', join(tmp, 'r.tgz'), '-C', dir, '--strip-components', '1'], (e) => (e && !readdirSync(dir).length ? no(e) : ok())));
      if (commit) { pages(dir); writeFileSync(join(dir, '.version'), commit); }
      index = null; return `${m[1]}/${m[2]} is in ${dir}`;
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  function pages(dir) {
    for (const f of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, f.name); if (f.isDirectory() && !f.name.startsWith('.') && f.name !== 'hooks') pages(p); else if (!/\.(?:mdx?|txt|csv|json)$|^licen[cs]e/i.test(f.name) || f.name.startsWith('.') || /^(?:claude|agents|gemini)\.md$/i.test(f.name)) rmSync(p, { recursive: true, force: true }); }
  }
  let index = null, filling = false;
  /** Brings in what is not there yet, one after the other. */
  async function fill() {
    if (filling) return; filling = true;
    for (const [repo, commit] of LIBRARY) { const mark = join(REPOS, repo.replace('/', '__'), '.version'); if (!existsSync(mark) || readFileSync(mark, 'utf8') !== commit) await get(repo, commit).then(console.log, (e) => console.error('repo', repo, e.message)).then(() => new Promise((r) => setTimeout(r, 5000))); } // unhurried: the laptop is in use
    filling = false;
  }
  function build() {
    const seen = new Set(), out = [];
    const walk = (dir) => { for (const f of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, f.name), rel = p.slice(REPOS.length + 1).replaceAll('\\', '/'); if (SKIP.test(rel.split('/').slice(1).join('/'))) continue; if (f.isDirectory()) walk(p); else if (/\.mdx?$/.test(f.name) && out.length < 20_000) add(p, rel); } };
    const add = (p, rel) => {
      const t = readFileSync(p, 'utf8'), k = createHash('md5').update(t).digest('base64'); if (t.length < 1000 || seen.has(k)) return; seen.add(k); // the same page is often in a project twice
      const n = parseNote(t, p), about = (/^description:\s*(?:[>|][-+]?\s*\r?\n)?((?:.+(?:\r?\n[ \t]+)?)+)/m.exec(n.head)?.[1] || n.body.replace(/^(#.*|\s*|[!<[].*)$/gm, '')).replace(/\s+/g, ' ').trim().slice(0, 600);
      out.push({ file: p, repo: rel.split('/')[0], title: (/^name:\s*(.+)$/m.exec(n.head)?.[1] || /^#+\s*(.+)$/m.exec(n.body)?.[1] || rel.split('/').pop()).slice(0, 90), skill: /SKILL\.md$/.test(rel), name: rel.split('/').slice(1).join(' ').replace(/[-_/.]/g, ' ').toLowerCase(), about, low: about.toLowerCase(), heads: (t.match(/^#{1,3} .+$/gm) || []).join(' ').toLowerCase().slice(0, 4000) });
    };
    walk(REPOS); return out;
  }
  /** The six that fit best. The start of a word counts, a rare word more than a common one, and no more than two from one project. */
  function find(words) {
    index ??= build(); const ws = wordsOf(words).map((w) => (w.length > 4 ? w.replace(/(ation|ating|ate|ies|ing|ed|es|s|e|y)$/, '') : w)).filter((w) => w.length > 1).map((w) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[^\p{L}\p{N}]/gu, '.')}`, 'u'));
    const hit = index.map((g) => ws.map((r) => (r.test(g.name) ? 3 : 0) + (r.test(g.low) ? 2 : 0) + (r.test(g.heads) ? 1 : 0))), rare = ws.map((_, i) => Math.log(1 + index.length / (1 + hit.filter((h) => h[i]).length)));
    const used = {}, out = [];
    for (const { g } of index.map((g, j) => ({ g, fit: hit[j].reduce((t, h, i) => t + h * rare[i], 0) * (hit[j].filter(Boolean).length / ws.length) * (g.skill ? 1.7 : 1) })).filter((x) => x.fit).sort((a, b) => b.fit - a.fit)) {
      if ((used[g.repo] = (used[g.repo] ?? 0) + 1) > 2) continue; out.push({ file: g.file, title: g.title, about: g.about.slice(0, 260) }); if (out.length === 6) break;
    }
    return out;
  }
  return { get, fill, find };
}
