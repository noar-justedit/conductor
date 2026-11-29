'use strict';
/*
 * Where config and playlists live.
 *
 * Development (`node src/main.js`): dev-data/ next to the sources, seeded from
 * config/ (2.3.0: config/ stays the clean template of every install, a run
 * from the sources never writes its role or passwords into it).
 * Installed: the program folder is read-only, so config lives in the user's
 * own folder, seeded on first run from the templates the build put in
 * <app>/config_template:
 *   Windows  %LOCALAPPDATA%\Conductor          (Conductor.exe = node.exe renamed)
 *   macOS    ~/Library/Application Support/Conductor   (Conductor.app)
 *   Linux    $XDG_CONFIG_HOME/conductor, i.e. ~/.config/conductor (.deb, AppImage)
 * The macOS and Linux launchers say "installed" with CONDUCTOR_PACKAGED=1.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const APP_NAME = 'Conductor';
// the folders of the app under its earlier names, newest first: OBS Conductor
// (1.3 - 2.3), OBS Playlist (1.0.1 - 1.2.x), OBS Scheduler
const OLD_DATA_DIRS = { win32: ['OBSConductor', 'OBSPlaylist', 'OBSScheduler'], darwin: ['OBSConductor'], linux: ['obs-conductor'] };
// written in the new folder when it was made from an older one (main.js adds
// the dock to OBS again, under its new name)
const MOVED_MARK = 'moved-from.txt';
const ROOT = path.resolve(__dirname, '..');

const isPackaged = () => process.env.CONDUCTOR_PACKAGED === '1' ||
  path.basename(process.execPath).toLowerCase() === 'conductor.exe';

/** The folder holding the user's own data, by system (see header). */
function systemDataDir(platform = process.platform, env = process.env, home = os.homedir()) {
  if (platform === 'win32') return path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), APP_NAME);
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', APP_NAME);
  return path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'conductor');
}

function userDataDir() {
  // tests / screenshots: a throw-away folder instead of the project's config/
  if (process.env.CONDUCTOR_DATA_DIR) { fs.mkdirSync(process.env.CONDUCTOR_DATA_DIR, { recursive: true }); return process.env.CONDUCTOR_DATA_DIR; }
  if (!isPackaged()) { const d = path.join(ROOT, 'dev-data'); fs.mkdirSync(d, { recursive: true }); return d; }
  const d = systemDataDir();
  // first run after a rename: the settings and playlists of the app under its
  // former name are copied over (the old folder is left untouched)
  if (!fs.existsSync(d)) {
    const base = path.dirname(d);
    const old = (OLD_DATA_DIRS[process.platform] || OLD_DATA_DIRS.linux).map(n => path.join(base, n))
      .find(o => fs.existsSync(path.join(o, 'config')));
    if (old) try {
      // the old logs stay where they are
      fs.cpSync(old, d, { recursive: true, filter: src => path.relative(old, src).split(path.sep)[0] !== 'logs' });
      fs.writeFileSync(path.join(d, MOVED_MARK), old + '\n');
    } catch (_) {}
  }
  fs.mkdirSync(d, { recursive: true });
  return d;
}

const settingsPath = () => path.join(userDataDir(), 'config', 'settings.yaml');
const playlistsDir = () => path.join(userDataDir(), 'config', 'playlists');

/** First run (installed copy, or from the sources): copy the templates. Never overwrites. */
function ensureDefaultConfig() {
  const settings = settingsPath();
  fs.mkdirSync(playlistsDir(), { recursive: true });
  const tpl = path.join(ROOT, isPackaged() ? 'config_template' : 'config');
  const first = !fs.existsSync(settings);
  if (first && fs.existsSync(path.join(tpl, 'settings.yaml'))) {
    fs.copyFileSync(path.join(tpl, 'settings.yaml'), settings);
  }
  // template playlists: first run only (one the user deleted stays deleted)
  const tplPl = path.join(tpl, 'playlists');
  if (first && fs.existsSync(tplPl)) {
    for (const f of fs.readdirSync(tplPl)) {
      const dest = path.join(playlistsDir(), f);
      if (f.endsWith('.yaml') && !fs.existsSync(dest)) fs.copyFileSync(path.join(tplPl, f), dest);
    }
  }
}

/** The former data folder this one was copied from (once: the mark is removed), or null. */
function takeMovedFrom() {
  const f = path.join(userDataDir(), MOVED_MARK);
  try { const old = fs.readFileSync(f, 'utf8').trim(); fs.rmSync(f, { force: true }); return old || null; }
  catch (_) { return null; }
}

module.exports = { APP_NAME, ROOT, OLD_DATA_DIRS, takeMovedFrom, isPackaged, systemDataDir, userDataDir, settingsPath, playlistsDir, ensureDefaultConfig };
