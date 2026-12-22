// ChatGPT beside Claude: OpenAI's own Codex program with the owner's own ChatGPT sign in, so it runs on that plan and needs
// no key. Every model of the account, and pictures. install.sh puts it in ~/Jarvis/codex.
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The program itself, not the npm script around it: an app opened from the dock has no node to run that with. */
function program(home) {
  if (process.env.JARVIS_CODEX) return process.env.JARVIS_CODEX;
  const root = join(home, 'codex', 'node_modules', '@openai'), exe = process.platform === 'win32' ? 'codex.exe' : 'codex';
  for (const p of existsSync(root) ? readdirSync(root) : []) {
    const v = join(root, p, 'vendor');
    for (const t of p.startsWith('codex-') && existsSync(v) ? readdirSync(v) : []) for (const f of [join(v, t, 'bin', exe), join(v, t, 'codex', exe)]) if (existsSync(f)) return f;
  }
  return '';
}

export function gpt(home, work) {
  const exe = program(home);
  const run = (args, ms = 30_000) => new Promise((ok) => (exe ? execFile(exe, args, { timeout: ms, maxBuffer: 5e7 }, (e, out, err) => ok({ ok: !e, text: `${out}${err}` })) : ok({ ok: false, text: '' })));
  const pictures = (dir) => readdirSync(dir).filter((f) => /\.(?:png|jpe?g|webp)$/i.test(f)).map((f) => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  const connected = async () => /logged in/i.test((await run(['login', 'status'])).text.replace(/not logged in/i, ''));
  return {
    here: Boolean(exe), connected,
    /** Opens ChatGPT's own sign in page in the browser and waits until it is done. */
    async signIn() { if (!exe) throw new Error('ChatGPT is not on this laptop yet. Run the install line again.'); await run(['login'], 300_000); if (!(await connected())) throw new Error('ChatGPT is not signed in yet. Try again.'); },
    async models() { const r = await run(['debug', 'models']); try { return JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)).models.filter((m) => m.visibility === 'list').map((m) => ({ id: m.slug, about: m.description })); } catch { return []; } },
    /** One job. ChatGPT may only write in a folder of its own, and what it made is looked up there, not taken from what it says. */
    async ask({ task, model, picture, look = [], signal }) {
      if (!exe) throw new Error('ChatGPT is not on this laptop yet. Run the install line again.');
      const dir = join(work, `chatgpt ${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`); mkdirSync(dir, { recursive: true });
      const last = join(dir, 'answer.txt'), args = ['exec', '--skip-git-repo-check', '--ephemeral', '--color', 'never', '-s', picture ? 'workspace-write' : 'read-only', '-C', dir, '-o', last, ...(model ? ['-m', model] : []), ...look.flatMap((f) => ['-i', f]), '-'];
      const said = await new Promise((ok, no) => {
        const p = spawn(exe, args, { signal, timeout: 900_000 }); let out = '';
        for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out = (out + d).slice(-4000); });
        p.on('error', no); p.on('exit', (code) => ok({ code, out }));
        p.stdin.end(picture ? `${task}\n\nMake this as a picture with your image generation tool and save the finished file in the current folder with a short clear name. Do not draw it with code.` : task);
      });
      const answer = existsSync(last) ? readFileSync(last, 'utf8').trim() : '';
      if (/not logged in|401|login/i.test(said.out) && !answer) throw new Error('ChatGPT is not signed in on this laptop. Press Connect ChatGPT on the Home screen.');
      if (/usage limit|rate limit/i.test(said.out) && !answer) throw new Error('The ChatGPT plan has reached its limit for now.');
      if (said.code !== 0 && !answer) throw new Error(`ChatGPT stopped: ${said.out.trim().split('\n').at(-1)?.slice(0, 200)}`);
      const files = pictures(dir);
      if (picture && !files.length) throw new Error(`ChatGPT made no picture. It said: ${answer.slice(0, 300)}`);
      return { answer, files, dir };
    },
  };
}
