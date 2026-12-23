// Jarvis's eyes and hands on the screen, used only when the owner asks for it. The owner says yes before the first touch.
// The text and the numbers go in as arguments, never as part of the script.
import { execFile } from 'node:child_process';
import { platform } from 'node:os';

const run = (cmd, args, env) => new Promise((ok, no) => execFile(cmd, args, { timeout: 15_000, windowsHide: true, env: { ...process.env, ...env } }, (err, out, bad) => (err ? no(new Error(String(bad || err.message).trim().slice(0, 300))) : ok(out))));

const MAC = `ObjC.import('CoreGraphics'); ObjC.import('Foundation');
function run([act, x, y, text]) {
  const p = $.CGPointMake(+x, +y), tap = $.kCGHIDEventTap, wait = (s) => $.NSThread.sleepForTimeInterval(s);
  const mouse = (type, button, n) => { const e = $.CGEventCreateMouseEvent(null, type, p, button); $.CGEventSetIntegerValueField(e, $.kCGMouseEventClickState, n); $.CGEventPost(tap, e); };
  if (act === 'click' || act === 'double' || act === 'right') {
    const [down, up, b] = act === 'right' ? [$.kCGEventRightMouseDown, $.kCGEventRightMouseUp, $.kCGMouseButtonRight] : [$.kCGEventLeftMouseDown, $.kCGEventLeftMouseUp, $.kCGMouseButtonLeft];
    mouse($.kCGEventMouseMoved, b, 0); wait(0.05);
    for (let n = 1; n <= (act === 'double' ? 2 : 1); n++) { mouse(down, b, n); wait(0.03); mouse(up, b, n); wait(0.05); }
  } else if (act === 'scroll') { mouse($.kCGEventMouseMoved, $.kCGMouseButtonLeft, 0); $.CGEventPost(tap, $.CGEventCreateScrollWheelEvent(null, $.kCGScrollEventUnitLine, 1, text === 'up' ? 8 : -8)); }
  else {
    const se = Application('System Events');
    if (act === 'type') {
      if (/^[\\x20-\\x7e\\s]*$/.test(text)) return se.keystroke(text);
      const me = Application.currentApplication(); me.includeStandardAdditions = true; // an emoji or an accent is no key: it goes in by pasting, and the clipboard is put back
      let old; try { old = me.theClipboard(); } catch (e) {}
      me.setTheClipboardTo(text); wait(0.1); se.keystroke('v', { using: 'command down' }); wait(0.5);
      if (old !== undefined) try { me.setTheClipboardTo(old); } catch (e) {}
      return;
    }
    const parts = text.toLowerCase().split('+'), key = parts.pop(), using = parts.map((k) => ({ cmd: 'command down', ctrl: 'control down', control: 'control down', command: 'command down', alt: 'option down', option: 'option down', shift: 'shift down' })[k]).filter(Boolean);
    const code = { enter: 36, return: 36, tab: 48, space: 49, backspace: 51, delete: 51, escape: 53, esc: 53, left: 123, right: 124, down: 125, up: 126, home: 115, end: 119, pageup: 116, pagedown: 121 }[key];
    if (code !== undefined) se.keyCode(code, { using }); else se.keystroke(key, { using });
  }
}`;
const WIN = `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Windows.Forms
Add-Type 'using System;using System.Runtime.InteropServices;public class J{[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);[DllImport("user32.dll")]public static extern void mouse_event(uint f,int x,int y,int d,IntPtr e);}'
[void][J]::SetProcessDPIAware(); $a=$env:J_ACT; $t=$env:J_TEXT
if ($a -in 'click','double','right','scroll') { [void][J]::SetCursorPos([int]$env:J_X,[int]$env:J_Y); Start-Sleep -Milliseconds 50 }
function tap($d,$u){ [J]::mouse_event($d,0,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 30; [J]::mouse_event($u,0,0,0,[IntPtr]::Zero) }
switch ($a) {
  'click' { tap 2 4 }
  'double' { tap 2 4; Start-Sleep -Milliseconds 60; tap 2 4 }
  'right' { tap 8 16 }
  'scroll' { $n = if ($t -eq 'up') { 720 } else { -720 }; [J]::mouse_event(0x800,0,0,$n,[IntPtr]::Zero) }
  'type' { [System.Windows.Forms.SendKeys]::SendWait(($t -replace '([+^%~(){}\\[\\]])','{$1}' -replace "\`r?\`n",'~')) }
  'key' { $p=$t.ToLower().Split('+'); $k=$p[-1]; $m=''; foreach($q in $p[0..($p.Count-2)]){ if($p.Count -gt 1){ $m+=@{ctrl='^';control='^';cmd='^';command='^';alt='%';option='%';shift='+'}[$q] } }
    $n=@{enter='{ENTER}';return='{ENTER}';tab='{TAB}';space=' ';backspace='{BACKSPACE}';delete='{DELETE}';escape='{ESC}';esc='{ESC}';left='{LEFT}';right='{RIGHT}';up='{UP}';down='{DOWN}';home='{HOME}';end='{END}';pageup='{PGUP}';pagedown='{PGDN}'}[$k]; if(-not $n){$n=$k}
    [System.Windows.Forms.SendKeys]::SendWait($m+$n) }
}`;
export const WIN_SCRIPT = WIN; // for the test: it must parse

/** act: click, double, right, scroll, type, key. x and y in screen points (Mac) or pixels (Windows). */
export async function touch({ act, x = 0, y = 0, text = '' }) {
  if (platform() === 'darwin') {
    try { return await run('osascript', ['-l', 'JavaScript', '-e', MAC, act, String(Math.round(x)), String(Math.round(y)), text]); } catch (err) {
      if (/not allowed|assistive|1002|-25211/i.test(err.message)) throw new Error('The Mac has not allowed Jarvis to click and type yet. In System Settings, Privacy and Security, the owner opens Accessibility (on macOS 27 it is called System and App Protection Override), presses plus, adds Jarvis and picks Override System Protections.');
      throw err;
    }
  }
  if (platform() === 'win32') return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(WIN, 'utf16le').toString('base64')], { J_ACT: act, J_X: String(Math.round(x)), J_Y: String(Math.round(y)), J_TEXT: text });
  throw new Error('Clicking and typing works on a Mac or Windows laptop.');
}

/** The name of the app the owner is in now, never what is in it. '' when it cannot be told. */
export function frontApp() {
  if (platform() === 'darwin') return run('/bin/sh', ['-c', 'lsappinfo info -only name "$(lsappinfo front)"']).then((o) => /"([^"]+)"\s*$/.exec(o.trim())?.[1] ?? '').catch(() => '');
  if (platform() === 'win32') return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Add-Type 'using System;using System.Runtime.InteropServices;public class F{[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();[DllImport("user32.dll")]public static extern int GetWindowThreadProcessId(IntPtr h,out int p);}'; $p=0; [void][F]::GetWindowThreadProcessId([F]::GetForegroundWindow(),[ref]$p); (Get-Process -Id $p).ProcessName`]).then((o) => o.trim()).catch(() => '');
  return Promise.resolve('');
}

const TERMINAL = ['on run argv', 'tell application "Terminal"', 'activate', 'if (count of windows) > 0 then', 'if (item 2 of argv is "answer") or not (busy of selected tab of front window) then', 'do script (item 1 of argv) in front window', 'return', 'end if', 'end if', 'do script (item 1 of argv)', 'end tell', 'end run'];
/** Runs a command in a Terminal window the owner sees, waits and gives back the end of what is in it. */
export async function terminal(command, wait = 3, answer = false) {
  const pause = new Promise((r) => setTimeout(r, Math.max(0, wait) * 1000));
  if (platform() === 'darwin') {
    try {
      if (command) await run('osascript', [...TERMINAL.flatMap((l) => ['-e', l]), command, answer ? 'answer' : 'new']);
      await pause;
      return String(await run('osascript', ['-e', 'tell application "Terminal" to get contents of selected tab of front window'])).trimEnd().slice(-4000) || 'The window is empty.';
    } catch (err) {
      if (/not allowed|-1743|not authori[sz]ed/i.test(err.message)) throw new Error('The Mac has not allowed Jarvis to use Terminal yet. Open System Settings, Privacy and Security, Automation and switch Terminal on under Jarvis.');
      throw err;
    }
  }
  if (platform() === 'win32') {
    if (!command) return 'On Windows look at the screen to read the window.';
    await run('cmd.exe', ['/c', 'start', 'Jarvis', 'powershell.exe', '-NoExit', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')]);
    await pause; return 'It runs in a new window. Look at the screen to read it.';
  }
  throw new Error('This works on a Mac or Windows laptop.');
}
