#!/bin/sh
# Turn the frames of jarvis_orb.py into the looping picture: art/make_orb_video.sh FRAMES_FOLDER
set -e
cd "$(dirname "$0")/.."
filter="[0]format=gbrp,curves=all='0/0 0.35/0.2 0.7/0.72 1/1',split=3[a][b][c];[b]gblur=5[b];[c]gblur=24[c];[a][b]blend=all_mode=screen:all_opacity=.8[d];[d][c]blend=all_mode=screen:all_opacity=.7,format=yuv420p"
ffmpeg -y -loglevel error -framerate 24 -i "$1/%04d.png" -filter_complex "$filter" -c:v libvpx-vp9 -crf 34 -b:v 0 -row-mt 1 -cpu-used 2 -g 48 -an public/jarvis-orb.webm
ffmpeg -y -loglevel error -i "$1/0000.png" -filter_complex "$filter,scale=360:-1" -c:v libwebp -quality 78 -frames:v 1 public/jarvis-orb.webp
ls -l public/jarvis-orb.*
