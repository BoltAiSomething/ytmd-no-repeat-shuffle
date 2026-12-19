// A shuffle that remembers, inside the YouTube Music Desktop App.
// install.mjs puts this file into the app. It runs in the app's YouTube Music page.
//
// Every playlist has a "bag": all its songs in a random order, minus the ones you've heard. While the
// app's own shuffle is on, the queue is filled from the bag. A song leaves the bag when it plays.
// When the bag runs low, the whole playlist is mixed and put in again.
(() => {
  if (window.__shuffleBag) return;
  const AHEAD = 50;                    // songs of ours in the queue after the one playing
  const REFILL = 20;                   // top up below this. The app adds songs of its own near the end: never get there
  const FRESH = 6 * 3600e3;            // read a playlist again after this long, to notice new songs
  const RETRY = 5 * 60e3;              // a playlist that couldn't be read: wait this long
  const KEY = 'shuffle-bag:';
  const MARK = 'shuffleBagId';         // written on the songs we put in the queue

  // ---------- the bag (no YouTube in here, so tests can use it) ----------

  const mix = list => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  class Bag {
    constructor(songs, left = mix(songs), readAt = 0) { this.songs = songs; this.left = left; this.readAt = readAt; }

    // The playlist changed: deleted songs come out, new ones go in at random places.
    update(songs) {
      const had = new Set(this.songs), now = new Set(songs);
      this.left = this.left.filter(s => now.has(s));
      for (const s of songs) if (!had.has(s)) this.left.splice(Math.floor(Math.random() * (this.left.length + 1)), 0, s);
      this.songs = songs;
    }

    // Takes a song out, once: it may be in there again for the next round.
    heard(ids) {
      const i = this.left.findIndex(s => ids.includes(s));
      if (i >= 0) this.left.splice(i, 1);
      return i >= 0;
    }

    // Shuffle was pressed: the songs you haven't heard, in a new order.
    remix() { this.left = mix(new Set(this.left)); }

    // Start over: every song counts as not heard.
    restart() { this.left = mix(this.songs); }

    // The next songs. queued: ids playing or waiting already.
    next(count, queued) {
      const skip = new Set(queued), out = [];
      const take = () => {
        for (const s of this.left) {
          if (out.length >= count) return;
          if (!skip.has(s)) { skip.add(s); out.push(s); }
        }
      };
      take();
      if (out.length < count && this.songs.length > 1) {
        // A new round. What's playing or waiting goes in its second half, so it doesn't come straight back.
        const fresh = mix(this.songs.filter(s => !skip.has(s))), late = mix(this.songs.filter(s => skip.has(s)));
        this.left.push(...fresh, ...late);
        take();
      }
      return out;
    }
  }

  window.__shuffleBag = { Bag, mix };
  if (!window.document) return;        // a test

  // ---------- YouTube Music ----------

  let store, player, app;
  let playlist = '', bag = null, song = '', fresh = true, pressed = false, busy = false, told = '';
  let again = '', over = false;        // the playlist to start over, and whether to say so
  let presses = 0;                     // how often you pressed shuffle
  let starting = false, hold = 0;      // the app is still making its own shuffled queue: wait for it, until this time
  const notBefore = {};
  const log = (...a) => console.log('[shuffle]', ...a);

  // A song in the queue, under both its forms (the song and its video).
  const forms = item => {
    const w = item?.playlistPanelVideoWrapperRenderer;
    return [item?.playlistPanelVideoRenderer ?? w?.primaryRenderer?.playlistPanelVideoRenderer,
      ...(w?.counterpart ?? []).map(c => c.counterpartRenderer?.playlistPanelVideoRenderer)].filter(Boolean);
  };
  const ids = item => [...new Set(forms(item).flatMap(f => [f[MARK], f.videoId]).filter(Boolean))];
  const mark = item => forms(item)[0]?.[MARK];

  function find(o, key, out = []) {
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) k === key ? out.push(v) : find(v, key, out);
    return out;
  }

  // Every song in a playlist, with the app's own sign-in, so private ones work too.
  async function read(id) {
    const songs = new Set();
    const page = await app.networkManager.fetch('/browse', { browseId: 'VL' + id });
    let part = find(page, 'musicPlaylistShelfRenderer')[0];      // not the suggestions under it
    for (let n = 0; part && n < 100; n++) {
      for (const row of find(part, 'musicResponsiveListItemRenderer')) {
        const v = row.playlistItemData?.videoId;                 // deleted songs are greyed out
        if (v && row.musicItemRendererDisplayPolicy !== 'MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT') songs.add(v);
      }
      const token = find(part, 'continuationCommand')[0]?.token;
      if (!token) break;
      part = (await app.networkManager.fetch('/browse', { continuation: token })).onResponseReceivedActions;
    }
    return [...songs];
  }

  function load(id) {
    try {
      const b = JSON.parse(localStorage.getItem(KEY + id));
      if (Array.isArray(b?.songs) && Array.isArray(b?.left)) return new Bag(b.songs, b.left, b.readAt || 0);
    } catch { /* damaged: start over */ }
    return null;
  }
  function save() {
    try { localStorage.setItem(KEY + playlist, JSON.stringify(bag)); } catch (e) { log('could not save:', e.name); }
  }

  // Queue entries for these songs. One song YouTube refuses makes it refuse them all, so then try halves.
  async function entries(list) {
    if (!list.length) return [];
    let got;
    try { got = (await app.networkManager.fetch('/music/get_queue', { videoIds: list })).queueDatas; } catch { /* refused */ }
    if (!got) {
      if (list.length === 1) { log('YouTube refused', list[0]); return []; }
      const half = list.length >> 1;
      return [...await entries(list.slice(0, half)), ...await entries(list.slice(half))];
    }
    const items = got.map(d => d.content).filter(i => forms(i).length);
    for (const item of items) {
      const id = list.find(s => ids(item).includes(s)) ?? ids(item)[0];
      for (const f of forms(item)) {
        f[MARK] = id;
        const w = f.navigationEndpoint?.watchEndpoint;
        if (w) {                       // say it's from the playlist, not from a throwaway queue
          w.playlistId = playlist;
          delete w.params; delete w.playerParams; delete w.playlistSetVideoId; delete w.index;
        }
      }
    }
    return items;
  }

  function toast(text) {
    app.dispatchEvent(new CustomEvent('yt-action', { bubbles: true, cancelable: false, composed: true, detail: {
      actionName: 'yt-open-popup-action', optionalAction: false, returnValue: [],
      args: [{ openPopupAction: { popup: { notificationActionRenderer: { responseText: { runs: [{ text }] } } },
        popupType: 'TOAST', uniqueId: 'shuffle-bag' } }, app] } }));
  }

  // Where things stand right now. at: the app's own selectedItemIndex can be out of date, the mark on the song isn't.
  function now() {
    const q = store.getState().queue, at = q.items.findIndex(i => forms(i)[0]?.selected);   // the other form can keep an old mark
    const id = player.getPlaylistId() || '';
    return { q, at, on: q.shuffleEnabled, id, ahead: at < 0 ? [] : q.items.slice(at + 1) };
  }
  // "RD..." are endless radios with no list to read, except RDCLAK: YouTube's own playlists.
  const whole = id => id && (!id.startsWith('RD') || id.startsWith('RDCLAK')) && !id.startsWith('QP');

  async function look() {
    if (busy || Date.now() < hold) return;
    const s = now();
    if (!s.on || s.at < 0) { if (!s.on) { fresh = true; playlist = ''; bag = null; } return; }
    const id = s.id.startsWith('QP') && playlist ? playlist : s.id;
    if (!whole(id) || Date.now() < (notBefore[id] ?? 0)) return;
    busy = true;
    const press = presses;
    try {
      if (id !== playlist) { over = false; playlist = id; bag = load(id); fresh = true; song = ''; }
      const still = () => { const t = now(); return Date.now() >= hold && t.on && (t.id === id || t.id.startsWith('QP')) && t.at >= 0; };
      if (!bag || Date.now() - bag.readAt > FRESH) {
        const songs = await read(id);
        if (!songs.length && !bag) throw Error('no songs in it');
        if (songs.length) { if (bag) bag.update(songs); else bag = new Bag(songs); }
        bag.readAt = Date.now();
        save();
        if (!still()) return;
      }
      if (again === id) { again = ''; over = true; song = ''; bag.restart(); save(); }
      let t = now();
      const playing = ids(t.q.items[t.at]), key = playing.join();
      let repeat = false;
      if (key !== song) {
        song = key;
        repeat = !bag.heard(playing) && bag.songs.some(x => playing.includes(x));
        save();
      }
      if (bag.songs.length < 3) return;
      let ours = t.ahead.filter(mark);
      if (!ours.length) fresh = true;                            // the app made a new queue
      const want = Math.min(AHEAD, bag.songs.length - 1);
      if (!fresh && ours.length >= Math.min(REFILL, want)) return;
      if (fresh) { bag.remix(); ours = []; }
      const list = bag.next(want - ours.length, [...playing, ...ours.flatMap(ids)]);
      const items = await entries(list);
      if (!items.length) throw Error('YouTube gave no songs');
      if (!still()) return;
      t = now();
      if (fresh) {
        const current = t.q.items[t.at];
        store.dispatch({ type: 'RESET_SHUFFLE_ITEMS', payload: { currentItem: current, queueItems: [current, ...items] }, shuffleBag: true });
        fresh = presses !== press;                               // pressed again meanwhile: once more
        if (over) toast(`Starting over: all ${bag.songs.length.toLocaleString()} songs are back in.`);
        else if (told !== id + pressed) toast(`Shuffling all ${bag.songs.length.toLocaleString()} songs. ${new Set(bag.left).size.toLocaleString()} you haven't heard yet.`);
        told = id + pressed; over = false;
        log(`${id}: ${bag.songs.length} songs, ${bag.left.length} to come`);
        // "Shuffle play" on a playlist picks the first song itself. If you've had that one, go on to ours.
        if (repeat && !pressed && player.getCurrentTime() < 20) player.nextVideo();
      } else {
        store.dispatch({ type: 'ADD_ITEMS', payload: { nextQueueItemId: t.q.nextQueueItemId, index: t.q.items.length, items,
          shuffleEnabled: t.q.shuffleEnabled, shouldAssignIds: true }, shuffleBag: true });
      }
      save();
    } catch (e) {                      // whatever goes wrong, YouTube's own shuffle carries on
      notBefore[id] = Date.now() + RETRY;
      log(`leaving ${id} to YouTube for now:`, e?.message ?? JSON.stringify(e)?.slice(0, 200));
    } finally { busy = false; }
  }

  async function start() {
    while (!(window.__YTMD_HOOK__ && (app = document.querySelector('ytmusic-app'))?.networkManager)) await new Promise(r => setTimeout(r, 500));
    store = window.__YTMD_HOOK__.ytmStateStore.store;
    player = window.__YTMD_HOOK__.ytmPlayerController.playerApi;
    // Notice the app's own shuffle: the button in the player bar, or a playlist started shuffled.
    const dispatch = store.dispatch;
    store.dispatch = function (action) {
      if (!action?.shuffleBag) {
        const type = action?.type;
        if (type === 'SET_SHUFFLE_ENDPOINTS') { starting = true; fresh = true; pressed = false; told = ''; }  // something new is put on
        if (type === 'SET_SHUFFLE_ENABLED') {
          hold = action.payload ? Date.now() + 4000 : 0;         // its songs come half a second later
          if (action.payload && !starting) { fresh = true; pressed = true; told = ''; }
        }
        if (type === 'RESET_SHUFFLE_ITEMS') { fresh = true; hold = 0; }
        if (type === 'ADD_ITEMS') { starting = false; hold = 0; }
      }
      return dispatch.apply(this, arguments);
    };
    // Every press of shuffle mixes again: the button, a keyboard shortcut and the Companion server's remote control all end up here. Right-click
    // the button to turn shuffle off.
    const queue = window.__YTMD_HOOK__.ytmPlayerController.queue, toggle = queue.shuffle;
    queue.shuffle = function () {
      const s = now(), id = s.id.startsWith('QP') && playlist ? playlist : s.id;
      if (!s.on) return toggle.apply(this, arguments);
      if (!whole(id) || (bag && bag.songs.length < 3)) { toggle.apply(this, arguments); return toggle.apply(this, arguments); }  // YouTube's own, off and on
      delete notBefore[id];
      presses++; fresh = true; pressed = true; told = '';
      look();
    };
    // Shift+click: forget which songs of this playlist you've heard. Also turns shuffle on.
    document.addEventListener('click', e => {
      if (!e.shiftKey || !e.target.closest?.('ytmusic-player-bar .shuffle')) return;
      e.preventDefault(); e.stopPropagation();
      const s = now(), id = s.id.startsWith('QP') && playlist ? playlist : s.id;
      if (whole(id)) { again = id; delete notBefore[id]; }
      queue.shuffle();
    }, true);
    document.addEventListener('contextmenu', e => {
      if (!e.target.closest?.('ytmusic-player-bar .shuffle')) return;
      e.preventDefault(); e.stopPropagation();
      if (now().on) { toggle.call(queue); toast('Shuffle is off.'); }
    }, true);
    Object.assign(window.__shuffleBag, { read, look, now, status: () => ({ playlist, songs: bag?.songs.length, left: bag?.left.length, fresh, busy }) });
    setInterval(() => look(), 1000);
    log('ready');
  }
  start();
})();
