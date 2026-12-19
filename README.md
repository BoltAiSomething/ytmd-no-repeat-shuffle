# No-Repeat Shuffle for YouTube Music Desktop

**A shuffle that plays every song in your playlist once before any song plays again.** It's for the [YouTube Music Desktop App](https://ytmdesktop.app) on Windows.

YouTube Music's own shuffle picks about 50 songs at a time and forgets what you've heard. On a big playlist the same handful of songs keeps coming back, and some songs you almost never hear. This fix keeps a list for every playlist of the songs you haven't heard yet, and plays only from that list.

- **No repeats** until the whole playlist has played, then it starts a new round.
- **Remembers** across restarts. Close the app tonight and carry on tomorrow.
- **Every playlist**, including private ones, Liked Music and playlists with thousands of songs.
- **Press shuffle again** for a fresh order. The song that's playing carries on.
- **Nothing extra to run.** It lives inside the app: no browser extension, no second program and no account.
- **One click to undo.** The original app is kept and can be put back exactly.

> Not made by or affiliated with YouTube, Google or the YouTube Music Desktop App team. This changes a copy of the app on your own PC.

---

## Contents

- [Install](#install)
- [Install with Claude](#install-with-claude)
- [Using it](#using-it)
- [After the app updates itself](#after-the-app-updates-itself)
- [Uninstall](#uninstall)
- [Troubleshooting](#troubleshooting)
- [How it works](#how-it-works)
- [FAQ](#faq)
- [License](#license)

---

## Install

**You need:**
- Windows 10 or 11.
- The **YouTube Music Desktop App**, installed from [ytmdesktop.app](https://ytmdesktop.app) or its [GitHub releases](https://github.com/ytmdesktop/ytmdesktop/releases). Tested with version **2.1.0**.
- **Node.js** 20.11 or newer, from [nodejs.org](https://nodejs.org), or run this in PowerShell:

  ```powershell
  winget install OpenJS.NodeJS.LTS
  ```

**Steps:**

1. Download this project: click the green **Code** button at the top of this page, then **Download ZIP**, and unzip it anywhere. If you use git, run this instead:

   ```powershell
   git clone https://github.com/BoltAiSomething/ytmd-no-repeat-shuffle.git
   ```

2. Double-click **`install.bat`** in the project folder.

   If YouTube Music is open, it closes, gets the fix and opens again. The window ends with **"Done: the shuffle is in."**

3. Play a playlist and press the **shuffle** button in the player bar.

**How you know it worked:** a small note appears at the bottom left, something like *"Shuffling all 1,918 songs. 1,906 you haven't heard yet."* That note appears only with the fix in.

If you prefer the command line, run this inside the project folder:

```powershell
node scripts/install.mjs
```

## Install with Claude

If you use [Claude Code](https://claude.com/claude-code) or another AI assistant that can run commands on your PC, it can do all of this for you. Copy the prompt from **[docs/INSTALL-WITH-CLAUDE.md](docs/INSTALL-WITH-CLAUDE.md)** and paste it into a new chat. It checks your setup, installs the fix, tells you how to check it and explains anything that goes wrong.

## Using it

| You do | What happens |
|---|---|
| Press **shuffle** (the button, a keyboard shortcut or a remote control) | Shuffle turns on. The next 50 songs are ones you haven't heard yet, in random order. |
| Press **shuffle** again while it's on | A new random order of the songs you still haven't heard. |
| Hold **Shift** and click the shuffle button | The playlist that's playing starts over: every song counts as not heard again. A note says *"Starting over: all 1,918 songs are back in."* Other playlists aren't touched. There is no undo. |
| **Right-click** the shuffle button | Shuffle turns off. A note says *"Shuffle is off."* |
| **Shuffle play** on a playlist page | The same no-repeat shuffle. If YouTube's first pick is one you've heard, it skips it. |
| Skip a song | It counts as heard. |
| Finish the whole playlist | A new round starts. The last songs you heard go in the second half of it, so they don't come straight back. |
| Add songs to the playlist | They join the round you're in, at random places, within 6 hours. |

**Good to know:**
- The number in the note can be lower than the one YouTube shows. Duplicates, greyed-out songs and songs YouTube no longer sends are left out.
- The first press on a very big playlist takes a few seconds, while the whole list is read. A 2,000-song playlist takes about 12 seconds.
- Radio stations and endless mixes ("Radio", "My Supermix") keep YouTube's own shuffle, because they have no fixed list of songs.
- What you've heard is remembered **per playlist and per PC**. It isn't shared with your phone or another computer.

## After the app updates itself

The YouTube Music Desktop App updates itself, and an update replaces the fix. The sign is that the *"Shuffling all…"* note stops appearing. **Double-click `install.bat` again.** What you've heard is still remembered.

If a new version is built differently, the installer says so and changes nothing. Please [open an issue](https://github.com/BoltAiSomething/ytmd-no-repeat-shuffle/issues) with the version number.

## Uninstall

Double-click **`uninstall.bat`**, or run:

```powershell
node scripts/install.mjs --undo
```

This puts back the exact original file the app came with. To see which one you have without changing anything:

```powershell
node scripts/install.mjs --check
```

It prints `app-2.1.0: has our shuffle` or `app-2.1.0: original`.

## Troubleshooting

| The installer says | What to do |
|---|---|
| `YouTube Music is still open` | The app hides in the system tray, near the clock. Right-click its icon there, choose **Quit**, and run the installer again. |
| `the YouTube Music Desktop App isn't installed here` | Install it from [ytmdesktop.app](https://ytmdesktop.app). The Microsoft Store version and other YouTube Music apps aren't supported. |
| `this version of the app is built differently` | That app version isn't supported yet. Nothing was changed. Please open an issue with the version number. |
| `the app's code and its fingerprint don't match already` | The app's files were already changed by something else. Reinstall the app from ytmdesktop.app, then run the installer. |
| `'node' is not recognized` | Install Node.js (see [Install](#install)), then open a **new** PowerShell window. |

| In the app | What to do |
|---|---|
| No *"Shuffling all…"* note | The fix isn't in, probably because the app updated. Run `install.bat` again. |
| The note appears, but songs repeat | Please open an issue with the playlist's size and what you pressed. If the fix runs into trouble it steps aside for 5 minutes and YouTube's own shuffle carries on, so music never stops. |
| The app won't start after installing | Run `uninstall.bat`. If that doesn't help, reinstall the app from ytmdesktop.app. Your sign-in and settings are kept. |

## How it works

The short version: the app is made with [Electron](https://www.electronjs.org), so the YouTube Music website runs inside it. The installer adds one script, [`src/shuffle.js`](src/shuffle.js), to the app. That script runs inside the YouTube Music page, reads the playlist with your own signed-in session and fills the queue from its no-repeat list.

The longer version, including how the app's tamper check is handled and what was measured, is in **[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)**.

## FAQ

**Does it send my data anywhere?**
No. It talks only to YouTube Music, through the app's own page and with your own sign-in, exactly like the app does. What you've heard is stored in the app's own local storage on your PC.

**Is it safe to change the app?**
The installer changes one file and the matching fingerprint in the app's `.exe`. It keeps an untouched copy, `app.asar.original`, next to the changed file. If anything fails halfway, it puts both back. `uninstall.bat` restores the exact original.

**Does it work on Mac or Linux?**
Not yet. The installer looks for the app where it installs on Windows. The script itself would work, but the install steps differ.

**Does it work on my phone?**
No. Phones use Google's official YouTube Music app, which can't be changed like this.

**Does it unlock Premium or block ads?**
No. It only changes the order songs play in.

**Can I change it and share my version?**
Yes. Change it however you like and share it, as long as nobody makes money from it. Keep the `LICENSE` file in your copy. See [License](#license).

**Can I sell it, or put it in something I sell?**
No. The license allows only non-commercial use. That includes charging for it, bundling it with a paid product or offering it as a paid service.

**Is it open source?**
Strictly speaking, it's *source-available*: all the code is here to read, change and share, but the official definition of "open source" doesn't allow a no-commercial-use rule, and this license has one.

## Development

```powershell
npm test
```

This runs the shuffle tests (playlists of 3 to 2,046 songs, many runs each) and, if the app is installed, builds a changed copy of it in a temporary folder to check it. Nothing on your PC is changed. Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Made by [BoltAiSomething](https://github.com/BoltAiSomething).

**[PolyForm Noncommercial 1.0.0](LICENSE).** In plain words (the [LICENSE](LICENSE) file is what counts):

- **You may** use it, copy it, change it and share it, changed or not, for free.
- **You may not** sell it or use it to make money, for example by charging for it, bundling it with something you sell or offering it as a paid service.
- **If you share it**, include the `LICENSE` file, with its `Required Notice:` line, so people know where it came from and what the rules are.

The YouTube Music Desktop App is a separate project with its own license. This repository contains none of its code.
