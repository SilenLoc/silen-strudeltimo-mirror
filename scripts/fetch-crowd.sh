#!/usr/bin/env bash
# Downloads the Glastonbury 2023 crowd singalong and beat-warps it to a fixed
# 150 BPM grid -> songs/samples/crowd-150.ogg (used by songs/hardtek-300.js).
# The audio is not committed to the repo; this rebuilds it locally.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/songs/samples/crowd-150.ogg}"
URL="https://www.youtube.com/watch?v=u3ETc0EHQyY"

if [[ -f $OUT && -z ${FORCE:-} ]]; then echo "already there: $OUT (FORCE=1 to rebuild)"; exit 0; fi
for bin in yt-dlp ffmpeg uv; do command -v "$bin" >/dev/null || { echo "missing: $bin" >&2; exit 1; }; done

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/dl" "$(dirname "$OUT")"
echo "→ downloading audio"
yt-dlp -q --no-warnings --no-playlist -f bestaudio -x --audio-format wav -o "$TMP/dl/src.%(ext)s" "$URL"
echo "→ beat-warping to 150 BPM (takes ~30 s)"
uv run -q --with librosa --with numpy --with soundfile python -I "$ROOT/scripts/warp.py" "$TMP/dl/src.wav" "$TMP/warped.wav"
ffmpeg -v error -y -i "$TMP/warped.wav" -c:a libvorbis -q:a 5 "$OUT"
echo "✓ $OUT"
