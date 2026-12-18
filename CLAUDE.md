# ytmd-no-repeat-shuffle

A no-repeat shuffle for the YouTube Music Desktop App (ytmdesktop.app) on Windows. Users and the docs are in README.md. The design is in docs/HOW-IT-WORKS.md.

## Layout
- `src/shuffle.js`: runs inside the app's music.youtube.com page. The `Bag` class at the top has no YouTube code, so the tests can load it in Node.
- `scripts/install.mjs`: puts `src/shuffle.js` into the app's `resources\app.asar` and updates the archive fingerprint in the app's `.exe`. Use `--undo` to restore and `--check` to report. It exports `open`, `entry`, `text`, `build` and `scripts` for the tests.
- `test/test.mjs`: bag tests, plus a build of a patched archive in a temp folder from the installed app, if there is one.
- `install.bat`, `uninstall.bat`: double-click wrappers.

## Rules
- `npm test` must pass. It never changes the real app. Only `scripts/install.mjs` without `--check` does, and only when a person asks for it.
- No dependencies. Plain Node 20.11+ and browser JavaScript.
- Any failure inside `shuffle.js` must leave YouTube's own shuffle working. Don't stop the music.
- Everything the installer changes must be restorable by `--undo`, byte for byte.
- No GitHub Actions workflows.
- Write for non-programmers in user-facing text: short sentences, exact button names.
- License: PolyForm Noncommercial 1.0.0 (`LICENSE`, SPDX `PolyForm-Noncommercial-1.0.0`). Keep its `Required Notice:` line, and don't call the project "open source".

## Testing in the running app
Start the app with `--remote-debugging-port=9333`, then use the Chrome DevTools Protocol (`http://127.0.0.1:9333/json`) to run JavaScript in the music.youtube.com page. The script exposes `window.__shuffleBag` (`status()`, `now()`, `read(id)`). Never call `location.reload()` in the page, because it can freeze the app. Restart the app instead.
