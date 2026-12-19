// The shuffle bag and the archive builder. Changes nothing on your PC:  node test/test.mjs
// (If the app is installed, its archive is read and a patched copy is built in a temp folder.)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build, entry, open, scripts, text } from '../scripts/install.mjs';

let good = 0, all = 0;
const check = (name, ok, more = '') => { all++; good += !!ok; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more}`); };
const code = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'shuffle.js'), 'utf8');
const window = {};
vm.runInNewContext(code, { window, console });
const { Bag } = window.__shuffleBag;
const list = n => Array.from({ length: n }, (_, i) => 'song' + i);

// Play like the app does: keep a queue filled from the bag, hear the next one.
function play(bag, count, queue = []) {
  const heard = [], want = Math.min(50, bag.songs.length - 1);
  for (let i = 0; i < count; i++) {
    if (queue.length < Math.min(20, want)) queue.push(...bag.next(want - queue.length, [...heard.slice(-1), ...queue]));
    const s = queue.shift();
    heard.push(s);
    bag.heard([s]);
  }
  return heard;
}

for (const n of [3, 5, 12, 33, 120, 2046]) {
  let bad = 0, near = 0;
  for (let run = 0; run < (n > 1000 ? 3 : 100); run++) {
    const heard = play(new Bag(list(n)), n * 3);
    for (let r = 0; r < 3; r++) if (new Set(heard.slice(r * n, r * n + n)).size !== n) bad++;
    if (heard.some((s, i) => i && s === heard[i - 1])) near++;
  }
  check(`${n} songs, 3 rounds: each round has every song once`, !bad, bad || '');
  check(`${n} songs: never twice in a row`, !near, near || '');
}
{
  const bag = new Bag(list(200)), first = play(bag, 60);
  const again = new Bag(...(b => [b.songs, b.left, b.readAt])(JSON.parse(JSON.stringify(bag))));
  again.remix();                                         // the app was restarted and shuffle pressed again
  check('it remembers after a restart', new Set([...first, ...play(again, 140)]).size === 200);
  again.restart();
  check('starting over: every song is back in, once', again.left.length === 200 && new Set(play(again, 200)).size === 200);
  const b = new Bag(list(50)); play(b, 10);
  const before = new Set(b.left);
  b.update([...list(50).slice(5), 'new']);
  check('a changed playlist', b.left.includes('new') && !b.left.includes('song0') && [...b.left].every(s => s === 'new' || before.has(s)));
}

const real = path.join(process.env.LOCALAPPDATA, 'youtube_music_desktop_app');
for (const dir of fs.existsSync(real) ? fs.readdirSync(real) : []) {
  const base = path.join(real, dir, 'resources', 'app.asar');
  if (!fs.existsSync(base)) continue;
  const was = open(fs.existsSync(base + '.original') ? base + '.original' : base);
  if (!entry(was.tree)) { console.log(`     ${dir}: built differently, skipped`); continue; }
  const tmp = path.join(fs.mkdtempSync(path.join(process.env.TEMP, 'shuffle-')), 'app.asar');
  const made = build(was, scripts());
  fs.writeFileSync(tmp, made.data);
  const is = open(tmp);
  check(`${dir}: the new archive reads back`, is.print === made.print && text(is).startsWith(text(was)) && text(is).includes('shuffle-bag'));
  const files = (t, p = '') => Object.entries(t.files).flatMap(([k, v]) => v.files ? files(v, p + '/' + k) : [[p + '/' + k, v]]);
  const same = files(was.tree).filter(([p, e]) => e.offset !== undefined && !p.endsWith('ytmview/preload.cjs'));
  const after = new Map(files(is.tree));
  check(`${dir}: all ${same.length} other files are untouched`, same.every(([p, e]) =>
    was.files.subarray(+e.offset, +e.offset + e.size).equals(is.files.subarray(+after.get(p).offset, +after.get(p).offset + e.size))));
  fs.rmSync(path.dirname(tmp), { recursive: true });
}
console.log(`${good} of ${all} passed`);
process.exit(good === all ? 0 : 1);
