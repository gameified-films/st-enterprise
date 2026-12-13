#!/bin/sh
# Assemble two independently resumable camera passes into a browser-ready master.
set -eu
ROOT=${1:-renders}
OUTPUT=${2:-deliverables/First-Light.mp4}
mkdir -p "$(dirname "$OUTPUT")"
for section in exterior bridge; do
  count=384
  if [ "$section" = bridge ]; then count=288; fi
  frame=0
  while [ "$frame" -lt "$count" ]; do
    image=$(printf '%s/%s/%04d.jpg' "$ROOT" "$section" "$frame")
    test -s "$image" || { echo "Missing $image" >&2; exit 1; }
    frame=$((frame+1))
  done
done
. cinematic/grade.sh
ffmpeg -y -loglevel error -framerate 24 -i "$ROOT/exterior/%04d.jpg" \
  -framerate 24 -i "$ROOT/bridge/%04d.jpg" -i "$ROOT/score.wav" \
  -filter_complex "[0:v]${GRADE},${ORBIT},trim=end_frame=384,fade=in:st=0:d=0.83[orbit];[1:v]${GRADE},trim=end_frame=288[room];[orbit][room]concat=n=2:v=1:a=0[film]" \
  -map '[film]' -map 2:a -c:v libx264 -preset fast -crf "${CRF:-19}" -g 48 -pix_fmt yuv420p \
  -color_trc bt709 -colorspace bt709 -color_primaries bt709 -c:a aac -b:a 256k \
  -metadata title="First Light" -metadata artist="Enterprise Bridge 01" \
  -metadata comment="Music by Michael Giacchino, Enterprising Young Men (Star Trek, 2009). Earth, Moon and stars based on Solar System Scope maps under CC BY 4.0. https://www.solarsystemscope.com/textures/ https://creativecommons.org/licenses/by/4.0/" \
  -movflags +faststart -t 28 "$OUTPUT"
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of compact "$OUTPUT"
