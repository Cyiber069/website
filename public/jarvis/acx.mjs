// The ACX Agent dashboard, from this laptop: who needs the owner, their chats, and sending what the owner approved.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function acx(home, base) {
  const file = join(home, '.acx'); // the sign in cookie, never the password
  let cookie = existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
  async function call(path, body) {
    if (!cookie) throw new Error('Not signed in to the ACX dashboard. Ask the owner to sign in at the bottom of the Jarvis window.');
    const res = await fetch(`${base}${path}`, { method: body ? 'POST' : 'GET', headers: { cookie, origin: base, 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { cookie = ''; throw new Error('The ACX dashboard signed this laptop out. Ask the owner to sign in again at the bottom of the Jarvis window.'); }
    if (!res.ok) throw new Error(data.message || data.error?.message || data.error || `The dashboard answered ${res.status}`);
    return data;
  }
  return {
    call,
    signedIn: () => Boolean(cookie),
    async signIn(password) {
      const res = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ password }), signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(res.status === 401 ? 'Wrong password.' : 'The dashboard did not answer. Try again.');
      cookie = (res.headers.get('set-cookie') || '').split(';')[0];
      writeFileSync(file, cookie, { mode: 0o600 });
    },
  };
}
