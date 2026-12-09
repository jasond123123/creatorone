// In-app updates from GitHub Releases (installed version only, not the portable .exe).
const { app } = require('electron');

let autoUpdater = null;
let status = { state: 'idle' };
let notify = () => {};

function set(s) {
  status = s;
  notify(status);
}

// electron-builder writes resources/app-update.yml from the "publish" settings in package.json.
function publishConfigured() {
  try {
    const yml = require('fs').readFileSync(require('path').join(process.resourcesPath, 'app-update.yml'), 'utf8');
    return !/YOUR_GITHUB_USERNAME/.test(yml);
  } catch { return false; }
}

function supported() {
  // Portable builds and dev runs can't self-update.
  return app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR && publishConfigured();
}

function init(onStatus) {
  notify = onStatus;
  if (!supported()) { set({ state: 'unsupported' }); return; }
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => set({ state: 'checking' }));
  autoUpdater.on('update-available', (i) => set({ state: 'downloading', version: i.version, percent: 0 }));
  autoUpdater.on('update-not-available', () => set({ state: 'latest' }));
  autoUpdater.on('download-progress', (p) => set({ ...status, state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => set({ state: 'ready', version: i.version }));
  autoUpdater.on('error', (e) => set({ state: 'error', message: String(e?.message || e).split('\n')[0] }));

  setTimeout(check, 4000);
  setInterval(check, 4 * 60 * 60 * 1000).unref?.();
}

function check() {
  if (!autoUpdater) return status;
  if (status.state === 'downloading' || status.state === 'ready') return status;
  autoUpdater.checkForUpdates().catch((e) => set({ state: 'error', message: String(e?.message || e).split('\n')[0] }));
  return status;
}

function install() {
  if (autoUpdater && status.state === 'ready') autoUpdater.quitAndInstall(true, true); // silent install, then reopen the app
}

module.exports = { init, check, install, get: () => status };
