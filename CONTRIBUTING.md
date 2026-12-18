# Contributing

Thanks for helping! Bug reports are the most useful thing.

## Reporting a problem
[Open an issue](https://github.com/BoltAiSomething/ytmd-no-repeat-shuffle/issues) with:
- The app version: the name of the `app-<version>` folder in `%LOCALAPPDATA%\youtube_music_desktop_app`.
- What `node scripts/install.mjs --check` prints.
- What you did, what you expected, and what happened. For repeats, include the playlist's size and which buttons you pressed.
- Leave out your playlist links if they're private.

## Changing the code
1. Fork the repository and make a branch.
2. Make your change. `CLAUDE.md` describes the layout and the rules.
3. Run `npm test`. Everything must pass.
4. Try it in the real app: `node scripts/install.mjs`, then play and shuffle a few playlists, big and small.
5. Open a pull request saying what you changed and how you tested it.

Please keep it dependency-free and keep `--undo` exact.

## License
This project uses the [PolyForm Noncommercial 1.0.0](LICENSE) license: free to use, copy, change and share, but not for making money. By opening a pull request, you agree that your contribution is shared under the same license. If you publish your own changed copy, keep the `LICENSE` file in it, including its `Required Notice:` line.
