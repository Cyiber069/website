// The Jarvis app: a window of its own, always on in the background, opening by itself with the laptop. The work is in server.mjs.
const { app, BrowserWindow, Menu, Notification, Tray, desktopCapturer, globalShortcut, nativeImage, powerSaveBlocker, screen, session, shell, systemPreferences } = require('electron');
const { createWriteStream, mkdirSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const HOME = process.env.JARVIS_HOME || join(homedir(), 'Jarvis');
mkdirSync(HOME, { recursive: true });
const log = createWriteStream(join(HOME, 'jarvis.log'), { flags: 'a', mode: 0o600 });
for (const k of ['log', 'error']) console[k] = (...a) => log.write(`${new Date().toISOString()} ${a.join(' ')}\n`);
// Whatever goes wrong is written down and Jarvis stays on, without a box full of code on the screen.
for (const k of ['uncaughtException', 'unhandledRejection']) process.on(k, (err) => console.error(k, err?.stack ?? err));
// An app opened from the dock does not know where the owner's own commands are.
process.env.PATH = [join(homedir(), '.local', 'bin'), process.env.PATH, ...(process.platform === 'win32' ? [] : ['/usr/local/bin', '/opt/homebrew/bin', '/usr/bin', '/bin'])].filter(Boolean).join(process.platform === 'win32' ? ';' : ':');

if (process.platform === 'darwin') process.env.JARVIS_HANDS = join(__dirname, 'node_modules', 'agent-desktop', 'bin', `agent-desktop-darwin-${process.arch}`); // read by fingers.mjs

let win, mini, glow, tray, brain, leaving = false;
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());
app.on('activate', () => showWindow());
app.on('before-quit', () => { leaving = true; brain?.quit(); globalThis.jarvisShell?.wa?.quit(); });
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function showWindow() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
const locked = (w, address) => {
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== new URL(address).origin) e.preventDefault(); });
};
const web = { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false };

const MAC = process.platform === 'darwin';
globalThis.jarvisShell = {
  show: showWindow,
  /** What the Mac lets Jarvis do on the screen. Windows does not ask. */
  may: () => ({ mac: MAC, screen: !MAC || systemPreferences.getMediaAccessStatus('screen') === 'granted', touch: !MAC || systemPreferences.isTrustedAccessibilityClient(false) }),
  /** Puts Jarvis in the list of the Mac and opens that page, so the owner only has to switch him on. */
  allow(what) {
    if (!MAC) return;
    if (what === 'touch') systemPreferences.isTrustedAccessibilityClient(true); else desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {});
    shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${what === 'touch' ? 'Privacy_Accessibility' : 'Privacy_ScreenCapture'}`);
  },
  again() { app.relaunch(); app.quit(); },
  mouse: () => screen.getCursorScreenPoint(),
  notify(title, body) { if (!Notification.isSupported()) return; const n = new Notification({ title, body, silent: true }); n.on('click', showWindow); n.show(); },
  /** The screen the mouse is on, as a picture, and where that is in the numbers a click needs. */
  async capture() {
    // Without the permission a Mac hands over a picture with only the wallpaper on it, which looks like an empty screen.
    if (!this.may().screen) { if (!this.asked) { this.asked = true; this.allow('screen'); } throw new Error('The Mac does not let Jarvis see the screen yet. The right settings page was opened: the owner switches Jarvis on there, and then Jarvis has to be opened again.'); }
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), k = Math.min(1, 1440 / d.size.width);
    const size = { width: Math.round(d.size.width * k), height: Math.round(d.size.height * k) };
    const lit = glow?.isVisible(); if (lit) { glow.hide(); await new Promise((r) => setTimeout(r, 60)); } // or the blue light is in the picture
    const all = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size }).finally(() => { if (lit && !glow.isDestroyed()) glow.showInactive(); });
    const pic = (all.find((s) => s.display_id === String(d.id)) ?? all[0])?.thumbnail;
    if (!pic || pic.isEmpty()) throw new Error('I could not see the screen. Allow Screen Recording for Jarvis in the system settings, then open Jarvis again.');
    const got = pic.getSize(), b = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : d.bounds;
    return { jpg: pic.toJPEG(82).toString('base64'), width: got.width, height: got.height, left: b.x, top: b.y, across: b.width, down: b.height };
  },
};

/** WhatsApp Business has a hidden window and a sign in of its own, so the owner's private WhatsApp stays out of it. */
if (app.hasSingleInstanceLock()) jarvisShell.wa = require('./wa.cjs')(require('electron'), { onState: (s) => brain?.waState?.(s), icon: join(__dirname, 'icon.png') });

app.whenReady().then(async () => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }].slice(process.platform === 'darwin' ? 0 : 1)));
  try { brain = await import(pathToFileURL(join(__dirname, 'server.mjs')).href); await brain.listening; } catch (err) { console.error('start', err.stack); const { dialog } = require('electron'); dialog.showErrorBox('Jarvis could not start', err.code === 'EADDRINUSE' ? 'Another Jarvis is still running. Restart the laptop and open it again.' : `${err.message}\n\nRun the install line again.`); return app.quit(); }
  const address = brain.address, own = new URL(address).origin;
  const may = (wc, what, origin) => ['media', 'fullscreen'].includes(what) && String(origin).startsWith(own);
  session.defaultSession.setPermissionRequestHandler((wc, what, done, d) => done(may(wc, what, d.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((wc, what, origin) => may(wc, what, origin));
  if (process.platform === 'darwin') await systemPreferences.askForMediaAccess('microphone').catch(() => {});

  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 620, backgroundColor: '#050506', title: 'Jarvis', titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default', autoHideMenuBar: true, webPreferences: web });
  locked(win, address);
  win.on('close', (e) => { if (!leaving) { e.preventDefault(); win.hide(); } }); // closing the window leaves Jarvis listening
  win.loadURL(address);
  // The sky is only drawn while the owner looks at it. It took the whole graphics chip, also behind other apps and with the window closed.
  const front = (on) => win.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('front', { detail: ${on} }))`).catch(() => {});
  win.on('focus', () => front(true)); for (const e of ['blur', 'hide', 'minimize']) win.on(e, () => front(false)); win.webContents.on('did-finish-load', () => front(win.isFocused()));

  // While the owner works in something else: a blue light around the whole screen, that no click ever lands on.
  const full = screen.getPrimaryDisplay().bounds;
  const panel = MAC ? { type: 'panel' } : {}; // also over an app in full screen
  glow = new BrowserWindow({ ...full, ...panel, frame: false, transparent: true, resizable: false, movable: false, focusable: false, skipTaskbar: true, show: false, hasShadow: false, enableLargerThanScreen: true, roundedCorners: false, webPreferences: web });
  locked(glow, address); glow.setIgnoreMouseEvents(true); glow.setAlwaysOnTop(true, 'screen-saver'); glow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); glow.setContentProtection(true); // not in the pictures he takes of the screen
  glow.loadURL(address.replace(/\/#.*/, '/glow.html'));
  const shine = () => { if (glow.getTitle() === 'on' && !win.isFocused()) { glow.setBounds(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds); glow.showInactive(); } else glow.hide(); };
  glow.webContents.on('page-title-updated', () => setImmediate(shine));
  // And only when he needs a yes or can be stopped: a small card at the bottom.
  const area = screen.getPrimaryDisplay().workArea;
  mini = new BrowserWindow({ ...panel, width: 440, height: 240, x: area.x + Math.round((area.width - 440) / 2), y: area.y + area.height - 252, frame: false, transparent: true, resizable: false, alwaysOnTop: true, skipTaskbar: true, focusable: false, show: false, hasShadow: false, webPreferences: web });
  locked(mini, address); mini.setAlwaysOnTop(true, 'floating'); mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  mini.loadURL(address.replace('/#', '/mini.html#'));
  mini.webContents.on('page-title-updated', (e, title) => { if (title === 'on' && !win.isFocused()) mini.showInactive(); else mini.hide(); }); // the strip says in its title when it has something
  win.on('focus', () => { mini.hide(); glow.hide(); }); win.on('blur', () => { if (mini.getTitle() === 'on') mini.showInactive(); shine(); });

  const icon = nativeImage.createFromPath(join(__dirname, 'icon.png')).resize({ width: 18, height: 18 });
  tray = new Tray(icon); tray.setToolTip('Jarvis');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open Jarvis', click: showWindow }, { label: 'Quit', click: () => app.quit() }]));
  tray.on('click', showWindow);
  globalShortcut.register('CommandOrControl+Shift+J', () => fetch(`${own}/wake`, { method: 'POST', headers: { 'x-jarvis': new URL(address).hash.slice(1) }, body: '{}' }).catch(() => {}));
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: true });
  powerSaveBlocker.start('prevent-app-suspension');
});
