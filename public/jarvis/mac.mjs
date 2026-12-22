// The parts of the Mac and the iPhone that need no app of their own: what is selected, a file to the phone, the printer, a
// number, a call, and a list in Reminders that both have, so the owner can talk to Jarvis through Siri from anywhere.
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const LIST = 'Jarvis';
/** What the owner says goes in as an argument, never into the script itself. */
const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { timeout: 25_000 }, (e, out, err) => {
  if (!e) return ok(String(out).trim());
  const why = String(err || e.message);
  no(new Error(/-1743|not authori[sz]ed/i.test(why) ? 'The Mac has not allowed this yet. In System Settings, Privacy and Security, Automation, switch on the app under Jarvis.' : why.slice(0, 300)));
}));
const script = (text, ...args) => run('osascript', ['-e', text, ...args]);
const real = (file) => { const f = resolve(String(file ?? '').replace(/^~(?=\/)/, homedir())); if (!file || !existsSync(f)) throw new Error('That file is not there.'); return f; };

const SELECTED = `tell application "Finder"
set out to ""
repeat with f in (get selection)
set out to out & POSIX path of (f as alias) & linefeed
end repeat
return out
end tell`;
const NUMBERS = `on run argv
set who to item 1 of argv
set out to ""
tell application "Contacts"
repeat with p in (get people whose name contains who)
repeat with t in (get phones of p)
set out to out & (name of p) & ": " & (value of t) & linefeed
end repeat
end repeat
end tell
return out
end run`;
const TAKE = `tell application "Reminders"
if not (exists list "${LIST}") then make new list with properties {name:"${LIST}"}
set out to ""
repeat with r in (get reminders of list "${LIST}" whose completed is false)
if remind me date of r is missing value then
set out to out & (name of r) & linefeed
set completed of r to true
end if
end repeat
return out
end tell`;
const RING = `on run argv
set d to (current date) + ((item 2 of argv) as integer) * 60
tell application "Reminders"
if not (exists list "${LIST}") then make new list with properties {name:"${LIST}"}
tell list "${LIST}" to make new reminder with properties {name:(item 1 of argv), remind me date:d}
end tell
end run`;

export const selected = async () => (await script(SELECTED)) || 'Nothing is selected in Finder.';
export const numbers = async (name) => (await script(NUMBERS, String(name))) || `Nobody called ${name} is in Contacts.`;
/** Rings on the iPhone too, when Reminders is on in iCloud on both. */
export const remind = (text, minutes = 1) => script(RING, String(text).slice(0, 300), String(Math.max(1, Math.round(minutes))));
/** What the owner told Siri to put on the Jarvis list. Ticked off as it is taken, so nothing is done twice. */
export const fromPhone = async () => { await run('/bin/sh', ['-c', 'pgrep -x Reminders >/dev/null || { open -gja Reminders; sleep 2; }']); return (await script(TAKE)).split('\n').map((l) => l.trim()).filter(Boolean); };
export function toPhone(file) {
  const f = real(file), cloud = join(homedir(), 'Library', 'Mobile Documents', 'com~apple~CloudDocs');
  if (!existsSync(cloud)) throw new Error('iCloud Drive is off on this Mac.');
  const d = join(cloud, LIST); mkdirSync(d, { recursive: true }); copyFileSync(f, join(d, basename(f)));
  return `It is on the way. On the iPhone: Files, iCloud Drive, ${LIST}, ${basename(f)}.`;
}
export const print = async (file) => { const f = real(file); if (/no system default/i.test(await run('lpstat', ['-d']))) throw new Error('No printer is set up on this Mac.'); await run('lp', ['-o', 'media=A4', '-o', 'fit-to-page', f]); return 'It is at the printer.'; };
/** The Mac shows the number with a Call button, so the owner presses the last one. */
export const call = async (number) => { const n = String(number).replace(/[^\d+]/g, ''); if (n.length < 5) throw new Error('That is not a phone number.'); await run('open', [`tel:${n}`]); return 'The number is on the screen. The owner presses Call.'; };
export const shortcut = async (name) => (name ? (await run('shortcuts', ['run', String(name)])) || 'Done.' : run('shortcuts', ['list']));
