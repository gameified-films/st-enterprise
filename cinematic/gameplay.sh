#!/usr/bin/env bash
# Frame-accurate WebGL, responsive controls and the offline game audio pass.
set -euo pipefail
root=${1:-renders}
take=${2:-warp}
out=${3:-"$root/watch"}
mkdir -p "$out"
. cinematic/grade.sh
audio=$take
formats=(wide square portrait)
case "$take" in
  warp|walk)
    seconds=30
    title='Warp to Vesper'
    actions=('seated 0 23' 'vesper 24 59' 'engaged 60 83')
    gain=1.25
    if [[ $take == walk ]]; then
      audio=warp
      formats=(square)
      title='Warp to Vesper · Bridge Walk'
    fi
    ;;
  entry)
    seconds=14
    title='Bridge entry'
    actions=('door 0 19' 'chair 158 197' 'seated 219 419')
    gain=0.88
    ;;
  *) echo 'Expected warp, walk or entry' >&2; exit 1 ;;
esac
for ((i=0;i<30*seconds;i++)); do
  file=$(printf '%s/%s/%04d.jpg' "$root" "$take" "$i")
  [[ -s $file ]] || { echo "Missing $file" >&2; exit 1; }
done
base=(-nostdin -y -loglevel error -filter_complex_threads 2 -threads 2 -framerate 30
  -i "$root/$take/%04d.jpg" -f f32le -ar 48000 -ac 2 -i "$root/audio/$audio.f32le")
for format in "${formats[@]}"; do
  case "$format" in
    wide) w=1920; h=864; crop="crop=1920:864:0:468"; rate=4700 ;;
    square) w=1080; h=1080; crop="crop=1664:1664:128:112,scale=1080:1080:flags=lanczos"; rate=3100 ;;
    portrait) w=1080; h=1920; crop="crop=1080:1920:420:0"; rate=4650 ;;
  esac
  inputs=()
  video="$out/$format-$seconds.mp4"
  graph="[0:v]${GRADE},${crop},setsar=1[shot0]"
  if [[ $take == walk ]]; then
    # The walk is already framed for square. Resample once during color conversion.
    video="$out/square-walk.mp4"
    rate=5100
    graph="[0:v]${GRADE/iw:ih/1080:1080:flags=lanczos}[shot0]"
  fi
  n=0
  for item in "${actions[@]}"; do
    read -r name first last <<< "$item"
    inputs+=(-threads 1 -i "$root/controls/$name-$format.png")
    graph+=";[$((n+2)):v]format=rgba,scale=$w:$h:flags=lanczos[ui$n]"
    graph+=";[shot$n][ui$n]overlay=enable='between(n,$first,$last)'[shot$((n+1))]"
    n=$((n+1))
  done
  graph+=";[shot$n]format=yuv420p[v]"
  ffmpeg "${base[@]}" "${inputs[@]}" -filter_complex "$graph" -map '[v]' -map 1:a \
    -c:v libx264 -threads 3 -profile:v high -level:v 4.1 -preset fast -pix_fmt yuv420p -g 60 \
    -b:v "${rate}k" -maxrate "$((rate*2))k" -bufsize "$((rate*3))k" -tag:v avc1 \
    -color_trc bt709 -colorspace bt709 -color_primaries bt709 \
    -af "volume=$gain,afade=in:d=0.04,afade=out:st=$((seconds-1)).45:d=0.55" \
    -c:a aac -ar 48000 -b:a 192k -movflags +faststart -t "$seconds" \
    -metadata title="$title" -metadata artist="Enterprise Bridge 01" \
    -metadata comment="Game recording. Earth, Moon and stars based on Solar System Scope maps, CC BY 4.0. https://www.solarsystemscope.com/textures/ https://creativecommons.org/licenses/by/4.0/" \
    "$video"
  echo "Encoded $format $take"
done
