# How it works

## The problem

YouTube Music's shuffle doesn't shuffle the whole playlist. When you press it, YouTube sends the app a queue of about 50 songs. When that queue runs low, it sends another 50, and it doesn't remember which ones you've already heard. On a playlist of a few hundred or a few thousand songs, the same songs keep coming back and others almost never play.

## The fix: a shuffle bag

A *shuffle bag* is how a person shuffles a deck of cards. You don't draw a random card and put it back. You mix the whole deck and deal it out.

For every playlist, the script keeps:

- `songs`: every playable song in the playlist, without duplicates.
- `left`: the songs you haven't heard in this round, in random order.

A song leaves `left` when it starts playing, whether it plays through or you skip it. The queue is always filled from the front of `left`. When `left` is empty, a new round is mixed. Songs that were just playing go in the second half of the new round, so the end of one round and the start of the next don't repeat each other.

Pressing shuffle again re-mixes `left`. You get a new order, but heard songs stay out until the round is over. Holding Shift while clicking the button starts the playlist over: `left` is filled with every song again.

The bag is kept in the page's `localStorage` under `shuffle-bag:<playlist id>`, so it survives restarts. The playlist is read again after 6 hours, so new songs get in and deleted ones come out.

## Inside the app

The YouTube Music Desktop App is an [Electron](https://www.electronjs.org) app. It shows the real `music.youtube.com` page and adds features around it. Two of its parts matter here:

- `window.__YTMD_HOOK__.ytmStateStore.store`: the page's state store. The queue lives here, and it changes through *actions* such as `ADD_ITEMS` and `RESET_SHUFFLE_ITEMS`.
- `document.querySelector('ytmusic-app').networkManager.fetch(path, body)`: the page's own way of talking to YouTube, already signed in. That's why private playlists and Liked Music work.

[`src/shuffle.js`](../src/shuffle.js) does three things:

1. **Reads the whole playlist.** `/browse` with `browseId: 'VL' + playlistId`, then `/browse` with each continuation token, about 100 songs per request. Greyed-out songs are skipped.
2. **Watches the shuffle.** It wraps the store's `dispatch` to notice when the app turns shuffle on or starts a new playlist shuffled. It wraps `ytmPlayerController.queue.shuffle`, the function the button, keyboard shortcuts and the remote control all call, so that a press while shuffle is on mixes again instead of turning it off.
3. **Fills the queue.** Once a second it checks the queue. It asks YouTube for the queue entries of the next songs from the bag (`/music/get_queue` with up to 50 video ids). Then it replaces the queue after the playing song (`RESET_SHUFFLE_ITEMS`), or tops it up when fewer than 20 of its songs are left (`ADD_ITEMS`). It stays ahead of the app, which otherwise adds its own songs near the end of the queue.

If one video id is unavailable, YouTube refuses the whole `get_queue` request, so the script splits the list in halves until it finds the bad one. If anything else goes wrong for a playlist, the script leaves it to YouTube's own shuffle for 5 minutes. A problem can make the shuffle worse, but it never stops the music.

## Getting the script into the app

The app's code is packed in one archive, `resources\app.asar`. An asar file is a small header, a JSON list of the files with their positions and SHA-256 hashes, then the files one after another.

The `.exe` is built with Electron's [ASAR integrity](https://www.electronjs.org/docs/latest/tutorial/asar-integrity) check turned on. It contains the SHA-256 of the archive's header and refuses to start if the archive doesn't match. The header in turn holds a hash for every file. So [`scripts/install.mjs`](../scripts/install.mjs):

1. Finds the newest `app-<version>` folder under `%LOCALAPPDATA%\youtube_music_desktop_app`.
2. Checks that the archive and the `.exe` agree, so nothing else has changed them.
3. Copies the untouched archive to `app.asar.original`, once. Every install starts from that copy, so installing twice doesn't stack.
4. Takes the page's preload script (`.vite/renderer/windows/ytmview/preload.cjs`) and adds one line to it: `require("electron").webFrame.executeJavaScript(<shuffle.js>)`. This runs the script in the page itself, where the store and the network manager are. The changed file goes at the end of the archive, and every other file stays exactly where it was.
5. Writes the new header with the file's new hashes, writes the archive to `app.asar.new`, reads it back and checks it, then swaps it in.
6. Writes the new header's hash into the `.exe`, in place of the old one. That's 64 characters, and nothing else in the `.exe` changes.

If any step fails, both files are put back. `--undo` copies `app.asar.original` back and writes its hash into the `.exe`.

The installer closes the app first (a normal close, never a forced one) and reopens it afterwards if it was running.

## What was measured

These were measured in version 2.1.0 of the app while building this, on real playlists of 14, 333 and 2,113 songs:

- Reading a playlist: about 100 songs per request, roughly 0.5 seconds each.
- A 2,113-song playlist turned into 1,929 different playable songs after duplicates and greyed-out songs were removed. The difference from YouTube's number is normal.
- Playlists of 14, 333 and about 1,900 songs: 13 of 13, 13 of 13 and 35 of 35 skips in a row were all different songs, with none heard before.
- After closing and reopening the app, none of the next 50 songs had been heard before.
- Shuffle pressed 4 times in a row, 3 times quickly, and through the remote control: a new order each time, none heard before.
- Shift+click, with shuffle off and on: every song of the playlist came back in, and another playlist's list didn't change.
- Turning shuffle off and on, a song ending by itself, and "Shuffle play" on a playlist page all worked.
- Uninstalling gave back a byte-for-byte identical archive.

Not tested: hours of continuous listening, and an actual app update.

## Limits

- Windows only, and only the YouTube Music Desktop App from ytmdesktop.app.
- An app update removes the fix until you install it again.
- Radio stations and endless mixes keep YouTube's own shuffle.
- What you've heard is stored per PC.
- YouTube can change its website at any time. If it changes the parts named above, the script steps aside and YouTube's own shuffle carries on until the script is updated.
