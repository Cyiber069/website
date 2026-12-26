import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The download link on the site must be the extension in the repo. After an extension change: npm run zip.
it('the extension download is the same as the extension folder', () => {
  const zip = 'public/acx-agent-extension.zip';
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'extension'], { encoding: 'utf8' }).trim().split('\n').sort();
  const packed = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n').filter((f) => !f.endsWith('/')).sort();
  expect(packed).toEqual(files);
  for (const f of files) expect(execFileSync('unzip', ['-p', zip, f]).equals(readFileSync(f)), f).toBe(true);
});
