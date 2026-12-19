# strudeltimo — Strudel player

A small desktop-style app that plays [Strudel](https://strudel.cc) `.js` song files, using the official
Strudel REPL (`@strudel/repl`) as a library: same engine, sounds and sample banks as strudel.cc.

- song list from a `songs/` folder, CodeMirror editor with pattern highlighting
- **Ctrl+Enter** play / update · **Ctrl+.** stop · **Ctrl+S** save back to disk
- edit a song in your own editor → it reloads live (and keeps playing)
- drag & drop or *Open…* any `.js` file; *Download* to export

## Setup with mise

```sh
mise install          # node + uv
mise run install      # fetch the crowd backing track, install `strudel-player` + app launcher
strudel-player        # or open "Strudel Player" from the app launcher
```

Other tasks: `mise run dev` (run from the checkout), `mise run crowd`, `mise run uninstall`.

Installed layout: app in `~/.local/share/strudel-player`, songs in `~/Music/strudel`,
server on `localhost:5917` (started on demand; `strudel-player stop` to stop it).

## Songs

- `songs/hardtek-300.js` — hardtek at 300 BPM over the Glastonbury 2023 crowd singing
  "Someone You Loved". The crowd audio is not in the repo: `mise run crowd` downloads it and
  beat-warps it (~110 BPM, drifting live) onto a fixed 150 BPM grid so it locks to the 300 BPM kick.
  Song key G minor, progression Gm → Eb → Bb → F.

Sample files a song needs go in `songs/samples/` and are served at `/files/samples/…`:

```js
await samples({ crowd: 'crowd-150.ogg' }, '/files/samples/')
```
