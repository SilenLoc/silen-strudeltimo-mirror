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

- `songs/someone-we-loved.js` — techno at 150 BPM over the Glastonbury 2023 crowd singing
  "Someone You Loved". The crowd audio is committed in `songs/samples/`; `mise run crowd` rebuilds it:
  it downloads the recording and beat-warps it (~110 BPM, drifting live) onto a fixed 150 BPM grid so it locks bar-for-bar to the kick,
  then compresses it into `crowd-loud.ogg` so it stays loud over the drums.
  Song key G minor, progression Gm → Eb → Bb → F. Levels are set in the song's `mix` block (faders in dB),
  and a master limiter keeps the summed mix from clipping.

Sample files a song needs go in `songs/samples/` and are served at `/files/samples/…`:

```js
await samples({ crowd: 'crowd-loud.ogg' }, '/files/samples/')
```
