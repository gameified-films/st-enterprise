#!/usr/bin/env bash
# Extend the original video streams without re-encoding their opening shots.
set -euo pipefail
ROOT=${1:-renders}
MODE=${2:-social}
LIB=${3:-deliverables}
OUT=${4:-deliverables}
if [[ "$MODE" != wide && "$MODE" != social ]]; then
  echo "Expected wide or social, got $MODE" >&2
  exit 1
fi
mkdir -p "$OUT" "$ROOT"
ROOT=$(realpath "$ROOT")
LIB=$(realpath "$LIB")
OUT=$(realpath "$OUT")
. cinematic/grade.sh
if [[ "$MODE" == "social" ]]; then
  F=30
  PREFIX=
  TOTAL=420
  BASE=200
else
  F=24
  PREFIX=w-
  TOTAL=336
  BASE=160
fi
for ((n=0;n<TOTAL;n++)); do
 if (( n<BASE )); then file=$(printf '%s/%sreverse/%04d.jpg' "$ROOT" "$PREFIX" "$n")
 else file=$(printf '%s/%sfly/%04d.jpg' "$ROOT" "$PREFIX" "$((n-BASE))"); fi
 if [[ ! -s "$file" ]]; then echo "Missing $file" >&2; exit 1; fi
done
# The illuminated edge of the glass is centered on the sun to the left
# of the bow. A short bloom falls away to uncover the 3D saucer.
if [[ $F -eq 30 ]]; then sx=.414; sy=.471; else sx=.452; sy=.418; fi
D="(pow((X/W-$sx),2)+pow((Y/H-$sy)*H/W,2))"
P="(T-6.662)"
A="min(1,exp(-pow($P/.114,2))*(1.045-.084*$D)+.76*exp(-pow($P/.193,2)-$D*6)+.42*exp(-pow($P/.266,2)-abs(Y/H-$sy)*93))"
CROSS="geq=lum='lum(X,Y)+(233-lum(X,Y))*($A)':cb='cb(X,Y)+(133-cb(X,Y))*($A)':cr='cr(X,Y)+(125-cr(X,Y))*($A)':enable='between(t,6.17,7.16)'"
CHAIN="[0:v]${GRADE},trim=end_frame=$BASE[rev];[1:v]${GRADE},${ORBIT},trim=end_frame=$((TOTAL-BASE))[out];[rev][out]concat=n=2:v=1:a=0,fps=$F,format=yuv420p,$CROSS,fade=out:st=13.36:d=0.61"
INPUT=(-nostdin -loglevel error -y -filter_complex_threads 3 -framerate "$F" -threads 1 -i "$ROOT/${PREFIX}reverse/%04d.jpg" -framerate "$F" -threads 1 -i "$ROOT/${PREFIX}fly/%04d.jpg")
VOPT=(-c:v libx264 -preset fast -crf 17.5 -g "$((2*F))" -profile:v high -color_trc bt709 -colorspace bt709 -color_primaries bt709 -pix_fmt yuv420p -r "$F" -fps_mode cfr -an -frames:v "$TOTAL")
if [[ "$MODE" == social ]]; then
   ffmpeg "${INPUT[@]}" -filter_complex "$CHAIN,split[v][square];[square]crop=1080:1080:0:420[s]" \
    -map '[v]' "${VOPT[@]}" -threads 3 -level:v 4.1 -maxrate 18M -bufsize 30M "$ROOT/tail-9x16.mp4" \
    -map '[s]' "${VOPT[@]}" -threads 2 -level:v 4.1 -maxrate 15M -bufsize 24M "$ROOT/tail-1x1.mp4"
else
   ffmpeg "${INPUT[@]}" -filter_complex "$CHAIN[v]" -map '[v]' "${VOPT[@]}" -threads 4 -level:v 4.0 "$ROOT/tail-Wide.mp4"
fi
join() {
  name=$1
  old=$2
  echo "Joining $name"
  manifest="$ROOT/list-$name.ffconcat"
  ffmpeg -v error -y -nostdin -i "$old" -map 0:v -c:v copy -an "$ROOT/head-$name.mp4"
  printf "ffconcat version 1.0\nfile '%s'\nduration 28.0\nfile '%s'\n" "$ROOT/head-$name.mp4" "$ROOT/tail-$name.mp4" > "$manifest"
  # Both segments contain closed GOPs and use the same AVC profile, SAR and timebase.
  ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$manifest" -i "$ROOT/extended.wav" -i "$old" -map 0:v:0 -map 1:a:0 -map_metadata 2 \
    -metadata title="First Light • Extended • $name" -c:v copy -c:a aac -ar 48000 -b:a 256k -movflags +faststart -t 42 "$ROOT/extended-$name.mp4"
  ffprobe -v error -show_entries stream=codec_name,width,height,start_time,r_frame_rate,duration,nb_frames -of compact "$ROOT/extended-$name.mp4"
  cp "$ROOT/extended-$name.mp4" "$OUT/First-Light-Extended-$name.mp4"
}
if [[ "$MODE" == social ]]; then
  join 9x16 "$LIB/First-Light-9x16.mp4"
  join 1x1 "$LIB/First-Light-1x1.mp4"
else
  join Wide "$LIB/First-Light.mp4"
fi
