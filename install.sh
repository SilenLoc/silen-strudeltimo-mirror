#!/usr/bin/env bash
# Installs Strudel player for the current user:
#   app      -> ~/.local/share/strudel-player
#   songs    -> ~/Music/strudel   (existing songs are never overwritten)
#   command  -> ~/.local/bin/strudel-player
#   launcher -> ~/.local/share/applications/strudel-player.desktop
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$HOME/.local/share/strudel-player"
SONGS_DIR="$HOME/Music/strudel"

mkdir -p "$APP_DIR" "$SONGS_DIR/samples" "$HOME/.local/bin" "$HOME/.local/share/applications" \
  "$HOME/.local/share/icons/hicolor/scalable/apps"

cp -r "$SRC/index.html" "$SRC/vite.config.js" "$SRC/package.json" "$SRC/package-lock.json" "$SRC/src" "$SRC/public" "$APP_DIR/"
(cd "$APP_DIR" && npm ci --no-audit --no-fund --loglevel=error)

# seed songs without clobbering edits
cp -rn "$SRC/songs/." "$SONGS_DIR/"

install -m 755 "$SRC/bin/strudel-player" "$HOME/.local/bin/strudel-player"
cp "$SRC/public/favicon.svg" "$HOME/.local/share/icons/hicolor/scalable/apps/strudel-player.svg"
cat >"$HOME/.local/share/applications/strudel-player.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Strudel Player
Comment=Play and live-code Strudel .js songs
Exec=$HOME/.local/bin/strudel-player %f
Icon=strudel-player
Terminal=false
Categories=AudioVideo;Audio;Music;
MimeType=text/javascript;
EOF
update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true

echo "installed. run: strudel-player   (songs live in $SONGS_DIR)"
