# Install with Claude

[Claude Code](https://claude.com/claude-code), in the desktop app or the terminal, can install this for you. It can also explain what it's doing. Other AI assistants that can run commands on your Windows PC work too.

1. Open a new chat in Claude Code.
2. Copy the whole prompt below and paste it in.
3. Answer if it asks you something, for example to quit the app from the tray.

---

```text
Please install "No-Repeat Shuffle for YouTube Music Desktop" on this Windows PC:
https://github.com/BoltAiSomething/ytmd-no-repeat-shuffle

It adds a shuffle that never repeats a song until the whole playlist has played, to the
YouTube Music Desktop App (ytmdesktop.app). Explain each step in plain words before you do it.

1. Check the requirements, and tell me what's missing and how to get it from an official source:
   - Windows 10 or 11.
   - The YouTube Music Desktop App is installed: a folder named app-<version> containing
     youtube-music-desktop-app.exe, under %LOCALAPPDATA%\youtube_music_desktop_app.
     It's tested with 2.1.0. If my version differs, tell me and carry on: the installer
     checks for itself and changes nothing if the app is built differently.
   - Node.js 20.11 or newer (`node --version`). If it's missing, it can be installed with
     `winget install OpenJS.NodeJS.LTS`. Ask me before installing it.

2. Get the project into a folder of my user profile, for example
   %USERPROFILE%\ytmd-no-repeat-shuffle: `git clone` if git is installed, otherwise download
   https://github.com/BoltAiSomething/ytmd-no-repeat-shuffle/archive/refs/heads/main.zip and
   unzip it. If the folder already exists, update it (git pull, or download again).

3. Read README.md and scripts/install.mjs before running anything, and tell me in two or three
   sentences what the installer will change. (It replaces resources\app.asar in the app's
   folder, keeps the original as app.asar.original, and updates the archive's fingerprint in
   the app's .exe.)

4. Run the tests, which change nothing: `node test/test.mjs`. They must all pass.

5. Install: `node scripts/install.mjs`. It closes YouTube Music if it's open and reopens it.
   If it says the app is still open, ask me to quit it from the system tray (right-click
   its icon near the clock, then Quit), and try again. Show me the installer's output.

6. Check: `node scripts/install.mjs --check` must say "has our shuffle". Then tell me how
   to see it working: play a playlist and press the shuffle button. A note at the bottom
   left says "Shuffling all N songs. M you haven't heard yet."

7. Finish with a short summary: what changed, how to undo it (uninstall.bat, or
   `node scripts/install.mjs --undo`), and that after the app updates itself I run
   install.bat again.

Rules: change nothing except what install.mjs changes. Don't edit the app's files yourself,
and don't run anything as administrator. If something fails, show me the exact message and
explain what it means before trying anything else.
```

---

## Uninstall with Claude

```text
Please undo "No-Repeat Shuffle for YouTube Music Desktop" on this PC. In the project folder
(https://github.com/BoltAiSomething/ytmd-no-repeat-shuffle, probably in my user folder), run
`node scripts/install.mjs --undo`, then `node scripts/install.mjs --check`, which must say
"original". Show me the output.
```

## For AI assistants working on this repository

[CLAUDE.md](../CLAUDE.md) explains how the project is put together and how to test changes.
