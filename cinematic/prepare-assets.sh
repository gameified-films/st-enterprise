#!/bin/sh
# Package a smaller set of mipmapped source images for real-time sampling.
# The offline renderer reads the full resolution originals.
set -eu
for name in earth_clouds earth_daymap earth_nightmap stars_milky_way; do
  ffmpeg -y -loglevel error -i "cinematic/maps/8k_$name.jpg" -vf scale=4096:2048:flags=lanczos -frames:v 1 -c:v libwebp -quality 89 "public/space/4k_$name.webp"
done
ffmpeg -y -loglevel error -i cinematic/maps/2k_moon.jpg -vf scale=1024:512:flags=lanczos -frames:v 1 -c:v libwebp -quality 93 public/space/moon.webp
