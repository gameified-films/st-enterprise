#!/bin/bash
set -euo pipefail
# Capture at 1080 by 1920 with a square-safe center for both deliverables.
root=${1:-renders}
out=${2:-deliverables}
mkdir -p "$out"
. cinematic/grade.sh
ffmpeg -loglevel error -nostdin -y -filter_complex_threads 2 \
  -threads 1 -framerate 30 -i "$root/exterior/%04d.jpg" -threads 1 -framerate 30 -i "$root/bridge/%04d.jpg" -i "$out/First-Light.mp4" \
  -filter_complex "[0:v]${GRADE},${ORBIT},trim=end_frame=480,fade=in:st=0:d=0.83[orbit];[1:v]${GRADE},trim=end_frame=360[room];[orbit][room]concat=n=2:v=1:a=0,format=yuv420p,split=2[p][square];[square]crop=1080:1080:0:420[s]" \
  -map '[p]' -map 2:a -map_metadata 2 -metadata title="First Light • Portrait" -c:v libx264 -preset fast -threads 2 -crf 17.5 -maxrate 18M -bufsize 30M -g 60 -keyint_min 1 -force_key_frames 4,12.9,16 -profile:v high -level:v 4.1 -pix_fmt yuv420p -r 30 -fps_mode cfr -color_trc bt709 -colorspace bt709 -color_primaries bt709 -c:a copy -movflags +faststart -t 28 "$root/First-Light-9x16.mp4" \
  -map '[s]' -map 2:a -map_metadata 2 -metadata title="First Light • Square" -c:v libx264 -preset fast -threads 2 -crf 17.5 -maxrate 15M -bufsize 24M -g 60 -keyint_min 1 -force_key_frames 4,12.9,16 -profile:v high -level:v 4.1 -pix_fmt yuv420p -r 30 -fps_mode cfr -color_trc bt709 -colorspace bt709 -color_primaries bt709 -c:a copy -movflags +faststart -t 28 "$root/First-Light-1x1.mp4"
for a in 9x16 1x1; do
 f=First-Light-$a.mp4
 ffprobe -v error -show_entries stream=duration,nb_frames,codec_name,width,height,r_frame_rate -of compact "$root/$f"
 cp "$root/$f" "$out/"
done
