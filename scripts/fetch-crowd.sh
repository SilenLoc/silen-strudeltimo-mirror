#!/usr/bin/env bash
# Downloads the Glastonbury 2023 crowd singalong and beat-warps it to a fixed
# 150 BPM grid -> songs/samples/crowd-150.ogg, then compresses it loud
# -> songs/samples/crowd-loud.ogg (used by songs/someone-we-loved.js).
# Both .ogg files are committed; this rebuilds them (FORCE=1 to redo an existing one).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/songs/samples/crowd-150.ogg}"
URL="https://www.youtube.com/watch?v=u3ETc0EHQyY"

LOUD="$(dirname "$OUT")/crowd-loud.ogg"
loudify() {
  echo "→ compressing to $LOUD"
  ffmpeg -v error -y -i "$OUT" \
    -af "acompressor=threshold=0.06:ratio=4:attack=5:release=120:makeup=6,alimiter=limit=0.85:level=false" \
    -c:a libvorbis -q:a 5 "$LOUD"
  echo "✓ $LOUD"
}
if [[ -f $OUT && -z ${FORCE:-} ]]; then
  echo "already there: $OUT (FORCE=1 to rebuild)"
  [[ -f $LOUD ]] || loudify
  exit 0
fi
for bin in yt-dlp ffmpeg uv; do command -v "$bin" >/dev/null || { echo "missing: $bin" >&2; exit 1; }; done

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/dl" "$(dirname "$OUT")"
echo "→ downloading audio"
yt-dlp -q --no-warnings --no-playlist -f bestaudio -x --audio-format wav -o "$TMP/dl/src.%(ext)s" "$URL"
echo "→ beat-warping to 150 BPM (takes ~30 s)"
uv run -q --with librosa --with numpy --with soundfile python -I "$ROOT/scripts/warp.py" "$TMP/dl/src.wav" "$TMP/warped.wav"
ffmpeg -v error -y -i "$TMP/warped.wav" -c:a libvorbis -q:a 5 "$OUT"
echo "✓ $OUT"
loudify
