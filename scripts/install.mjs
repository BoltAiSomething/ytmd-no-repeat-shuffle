// Puts src/shuffle.js into the YouTube Music Desktop App (ytmdesktop.app, Windows), or takes it out again.
//
//   node scripts/install.mjs           put it in (again after the app updates itself)
//   node scripts/install.mjs --undo    back to the original app
//   node scripts/install.mjs --check   say which it is, change nothing
//
// The app keeps its code in one archive, app.asar, and the .exe holds the archive's fingerprint (SHA-256):
// they must match, or the app won't start. So both change together. The untouched archive stays next
// to it as app.asar.original, and every install starts from that one.
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.join(import.meta.dirname, '..');
const HOME = path.join(process.env.LOCALAPPDATA, 'youtube_music_desktop_app');
const EXE = 'youtube-music-desktop-app.exe';
const INSIDE = ['.vite', 'renderer', 'windows', 'ytmview', 'preload.cjs'];   // runs in the YouTube Music page
const MARK = '\n/* shuffle-bag */\n';
const SCRIPTS = [path.join('src', 'shuffle.js')];
const BLOCK = 4 * 1024 * 1024;

const sha = data => createHash('sha256').update(data).digest('hex');
const stop = why => { console.error('\nNothing was changed: ' + why); process.exit(1); };

// An asar is: four numbers, a JSON list of the files in it, then the files one after another.
export function open(file) {
  const raw = fs.readFileSync(file);
  const length = raw.readUInt32LE(12);
  const list = raw.subarray(16, 16 + length).toString('utf8');
  return { list, tree: JSON.parse(list), files: raw.subarray(8 + raw.readUInt32LE(4)), print: sha(list) };
}
export const entry = (tree, where = INSIDE) => where.reduce((dir, name) => dir?.files?.[name], tree);
export const text = (asar, where) => { const e = entry(asar.tree, where); return asar.files.subarray(+e.offset, +e.offset + e.size).toString('utf8'); };

export const scripts = () => SCRIPTS.map(f => fs.readFileSync(path.join(HERE, f), 'utf8'));

export function build(asar, codes) {
  const tree = structuredClone(asar.tree), added = [];
  let end = asar.files.length;
  const put = (where, data) => {                         // the new file goes at the end, the rest stays where it is
    const e = entry(tree, where), blocks = [];
    for (let i = 0; i < data.length; i += BLOCK) blocks.push(sha(data.subarray(i, i + BLOCK)));
    e.offset = String(end);
    e.size = data.length;
    e.integrity = { algorithm: 'SHA256', hash: sha(data), blockSize: BLOCK, blocks };
    end += data.length;
    added.push(data);
  };
  put(INSIDE, Buffer.from(text(asar) + MARK + codes.map(c => `require("electron").webFrame.executeJavaScript(${JSON.stringify(c)});\n`).join('')));
  const list = Buffer.from(JSON.stringify(tree)), padded = Math.ceil(list.length / 4) * 4;
  const head = Buffer.alloc(16 + padded);
  head.writeUInt32LE(4, 0); head.writeUInt32LE(8 + padded, 4); head.writeUInt32LE(4 + padded, 8); head.writeUInt32LE(list.length, 12);
  list.copy(head, 16);
  return { data: Buffer.concat([head, asar.files, ...added]), print: sha(list) };
}

// Where in the .exe the fingerprint is, and what it says.
function fingerprint(exe) {
  const raw = fs.readFileSync(exe);
  const start = Buffer.from('[{"file":"resources\\\\app.asar","alg":"SHA256","value":"');
  const at = raw.indexOf(start);
  if (at < 0 || raw.indexOf(start, at + 1) >= 0) return null;
  const value = raw.subarray(at + start.length, at + start.length + 64).toString('latin1');
  return /^[0-9a-f]{64}$/.test(value) ? { at: at + start.length, value } : null;
}
function stamp(exe, at, print) {
  const f = fs.openSync(exe, 'r+');
  try { fs.writeSync(f, print, at, 'latin1'); } finally { fs.closeSync(f); }
}

const powershell = script => execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim();
const running = () => Number(powershell(`@(Get-Process youtube-music-desktop-app -ErrorAction SilentlyContinue).Count`));

function closeApp() {
  if (!running()) return false;
  console.log('Closing YouTube Music...');
  powershell(`Get-Process youtube-music-desktop-app | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { [void]$_.CloseMainWindow() }`);
  for (let i = 0; i < 20 && running(); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  if (running()) stop('YouTube Music is still open. Quit it (also from the tray, by the clock) and run this again.');
  return true;
}

function main() {
  const how = process.argv[2] ?? '';
  if (!['', '--undo', '--check'].includes(how)) stop(`I don't know "${how}".`);
  if (!fs.existsSync(HOME)) stop('the YouTube Music Desktop App isn\'t installed here.');
  const newest = fs.readdirSync(HOME).filter(d => /^app-\d/.test(d) && fs.existsSync(path.join(HOME, d, EXE)))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
  if (!newest) stop('I can\'t find the app\'s folder.');
  const exe = path.join(HOME, newest, EXE), live = path.join(HOME, newest, 'resources', 'app.asar'), original = live + '.original';

  const current = open(live), seal = fingerprint(exe);
  const patched = !!entry(current.tree) && text(current).includes(MARK);
  console.log(`${newest}: ${patched ? 'has our shuffle' : 'original'}`);
  if (how === '--check') return;
  if (!entry(current.tree)) stop('this version of the app is built differently. Please open an issue with its version number.');
  if (!seal) stop('I can\'t find the fingerprint in the .exe, so this version works differently.');
  if (seal.value !== current.print) stop('the app\'s code and its fingerprint don\'t match already. Reinstall the app from ytmdesktop.app.');
  if (patched && !fs.existsSync(original)) stop('the original is missing. Reinstall the app from ytmdesktop.app.');
  if (how === '--undo' && !patched) return;

  const clean = patched ? open(original) : current;
  const next = how === '--undo' ? { data: fs.readFileSync(original), print: clean.print }
    : build(clean, scripts());

  const reopen = closeApp();
  if (!patched) fs.copyFileSync(live, original);
  const before = fs.readFileSync(live);
  try {
    fs.writeFileSync(live + '.new', next.data);
    if (open(live + '.new').print !== next.print) throw Error('the new archive didn\'t come out right');
    fs.renameSync(live + '.new', live);
    stamp(exe, seal.at, next.print);
    if (fingerprint(exe)?.value !== next.print) throw Error('the fingerprint wasn\'t written');
  } catch (e) {                        // put both back
    fs.writeFileSync(live, before);
    stamp(exe, seal.at, seal.value);
    stop(e.message);
  }
  console.log(how === '--undo' ? 'Done: this is the original app again.' : 'Done: the shuffle is in.');
  if (reopen) {
    // Through Explorer, like a double-click. Otherwise the app belongs to whatever ran this script (Claude, for
    // example), and Windows closes both when that program updates itself.
    spawn('explorer.exe', [exe], { detached: true, stdio: 'ignore' }).unref();
    console.log('YouTube Music is starting again.');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
