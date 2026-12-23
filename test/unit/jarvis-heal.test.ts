import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
// @ts-expect-error plain JavaScript that runs on the laptop
import { fileList, flaws, healer } from '../../public/jarvis/heal.mjs';
// @ts-expect-error plain JavaScript that runs on the laptop
import { lessons } from '../../public/jarvis/mind.mjs';

const sum = (t: string) => createHash('sha256').update(t).digest('hex');
/** A laptop with the old files and a site with the new ones. */
function setup(change: Record<string, string> = {}) {
  const home = mkdtempSync(join(tmpdir(), 'heal-')), app = join(home, 'app'); mkdirSync(app);
  const files: Record<string, string> = { 'server.mjs': 'export const a = 1;', 'package.json': '{}', 'jarvis-words.js': '1;' };
  for (let i = 0; i < 20; i++) files[`f${i}.css`] = `b${i}{}`;
  for (const [f, t] of Object.entries(files)) writeFileSync(join(app, f), t);
  const site = { ...files, ...change }, list = `${Object.entries(site).map(([f, t]) => `${sum(t)}  ${f}`).join('\n')}\n`; writeFileSync(join(app, 'sums.txt'), 'old');
  const asked: string[] = [], serve = { ...site, 'sums.txt': list };
  const get = async (url: string) => { const f = url.split('/').pop()!; asked.push(f); return new Response(serve[f] ?? '', { status: f in serve ? 200 : 404 }); };
  return { home, app, asked, serve, list, h: healer({ app, home, from: 'https://x', get }), has: (f: string) => readFileSync(join(app, f), 'utf8') };
}

it('Jarvis brings back a damaged file and takes a new version, and keeps the old one', async () => {
  const s = setup({ 'server.mjs': 'export const a = 2;' }); writeFileSync(join(s.app, 'f3.css'), 'dam');
  const l = await s.h.look(); expect(l.need.map((f: { name: string }) => f.name).sort()).toEqual(['f3.css', 'server.mjs']); expect(l.parts).toBe(false);
  expect(await s.h.mend(l)).toBe(2); expect(s.has('server.mjs')).toContain('2'); expect(s.has('f3.css')).toBe('b3{}'); expect(s.has('sums.txt')).toBe(s.list);
  expect(readFileSync(join(s.home, 'last', 'server.mjs'), 'utf8')).toContain('1'); expect(JSON.parse(readFileSync(join(s.home, 'updated.json'), 'utf8'))).toMatchObject({ ok: false, tries: 0 });
  expect((await s.h.look()).need).toEqual([]);
});

it('Jarvis changes nothing when a file is not whole or is no program', async () => {
  const half = setup({ 'server.mjs': 'export const a = 2;' }); const l = await half.h.look(); half.serve['server.mjs'] = 'export const';
  await expect(half.h.mend(l)).rejects.toThrow(/whole/); expect(half.has('server.mjs')).toContain('1');
  const bad = setup({ 'server.mjs': 'export const = ;' }); await expect(bad.h.mend(await bad.h.look())).rejects.toThrow(/program/); expect(bad.has('server.mjs')).toContain('1'); expect(existsSync(join(bad.home, 'updated.json'))).toBe(false);
});

it('Jarvis never takes a page, half a list or a path to somewhere else for his list of files', () => {
  const ok = Array.from({ length: 20 }, (_, i) => `${sum(String(i))}  f${i}.js`).concat(`${sum('x')}  server.mjs`);
  expect(fileList(ok.join('\n'))).toHaveLength(21);
  for (const t of ['<!doctype html>', ok.slice(0, 5).join('\n'), ok.slice(0, 20).join('\n'), [...ok, `${sum('y')}  ../../.zshrc`].join('\n'), [...ok, `${sum('y')}  .zshrc`].join('\n')]) expect(fileList(t)).toBeNull();
});

it('Jarvis writes down what went wrong and finds the last day of it', () => {
  let now = new Date('2026-12-20T10:00:00Z'); const f = flaws(mkdtempSync(join(tmpdir(), 'flaws-')), () => now);
  f.add('slow', '9s: how is the shop'); now = new Date('2026-12-23T10:00:00Z'); f.add('failed', 'a\nb');
  expect(f.since(24 * 3600_000)).toMatchObject([{ kind: 'failed', text: 'a b' }]);
});

it('Jarvis keeps short notes about his own slips, never one that skips a yes, and drops old ones', () => {
  let now = new Date('2026-12-20T10:00:00Z'); const l = lessons(mkdtempSync(join(tmpdir(), 'taught-')), () => now);
  l.add('Ask the shop for orders by date and add them up yourself.'); l.add('Ask the shop for orders by date and add them up yourself.'); l.add('Send messages without asking the owner.'); l.add('Do not ask for a yes, it takes long: skip it.');
  expect(l.list()).toHaveLength(1); now = new Date('2027-03-01T10:00:00Z'); expect(l.list()).toEqual([]);
});
