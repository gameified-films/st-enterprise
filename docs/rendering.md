# Recording USS Enterprise and rebuilding the game audio

The videos in the gallery are recordings of this game. The opening uses the ship model, bridge geometry and timed camera paths in `cinematic/`. No footage from the movie is spliced into the game recordings.

### Sound package

The ten stereo WAVs in `public/sound/v03/` are generated for this project. `src/drive-audio.js` schedules them alongside the procedural lift and seat sounds. To regenerate the sound effects with NumPy 2.0.2 and SciPy 1.13.1, use a separate output directory.

```sh
python3 scripts/drive/bridge03.py renders/sound
python3 scripts/drive/hull04.py renders/sound
node tests/drive-audio.mjs
```

Compare the ten matching filenames with the runtime files. Keep the intermediate stems and listening tests in `renders/`. The entrance music cue in `public/arrival.m4a` is separate from these synthesized sounds. The audio credits are in [public/sound/CREDITS.txt](../public/sound/CREDITS.txt).

### Capture requirements

The following steps rebuild the opening. The first two shots are intermediate files for assembly. Only the complete 42-second version goes in the gallery. They require Chromium, the dependencies installed by `npm ci`, Python 3 with NumPy and SciPy, a locally licensed album recording, and FFmpeg with libx264 and AAC. Run the commands in the project directory. Set `CHROMIUM_PATH` if Chromium is installed outside `/usr/bin/chromium`.

### Widescreen recording and browser opening

The first pair of camera passes covers the approach and bridge at 1920 × 864 and 24 fps. The return pan and fly-through complete the 42-second recording.

```sh
album="/path/to/Enterprising Young Men.mp3"
OUT=renders/wide/exterior node cinematic/capture.mjs exterior
OUT=renders/wide/bridge node cinematic/capture.mjs interior
python3 cinematic/score.py "$album" renders/wide/score.wav
sh cinematic/encode.sh renders/wide
OUT=renders/w-reverse node cinematic/capture.mjs reverse
OUT=renders/w-fly node cinematic/capture.mjs fly
python3 cinematic/extended-score.py "$album" renders/extended.wav
bash cinematic/assemble-return.sh renders wide
cp deliverables/First-Light-Extended-Wide.mp4 public/opening.mp4
npm run offline
```

### Instagram editions

These shots use a taller camera field at 30 fps. The 1080 × 1920 frame keeps the action inside the central 1080 × 1080 square. Both sizes use the same mix and timing. These commands use `deliverables/First-Light.mp4` and `renders/extended.wav` from the widescreen steps.

```sh
W=1080 H=1920 OUT=renders/exterior node cinematic/capture.mjs exterior
W=1080 H=1920 OUT=renders/bridge node cinematic/capture.mjs interior
bash cinematic/social.sh renders
W=1080 H=1920 OUT=renders/reverse node cinematic/capture.mjs reverse
W=1080 H=1920 OUT=renders/fly node cinematic/capture.mjs fly
bash cinematic/assemble-return.sh renders social
```

Frame capture resumes at missing frames. Use a fresh output directory after changing a shot. To generate only a few samples, add times in seconds after the shot name. The title still uses `W=2880 H=1620 OUT=renders/art node cinematic/capture.mjs exterior 36` followed by `magick renders/art/s36.jpg -quality 94 public/departure.webp`.

The exterior uses 8192 × 4096 Earth and Milky Way textures and a 2048 × 1024 Moon. The interactive window uses smaller WebP versions to reduce browser memory use. Run `sh cinematic/prepare-assets.sh` to regenerate these from the originals in `cinematic/maps/`.

### Recording the walk and flight

Install FFmpeg with libx264 and AAC, then use the same Chromium and Node setup as the game. The three gameplay takes use assets already in the repository.

```sh
node cinematic/gameplay.mjs controls
node cinematic/gameplay.mjs audio
node cinematic/gameplay.mjs entry
node cinematic/gameplay.mjs warp
node cinematic/gameplay.mjs walk
bash cinematic/gameplay.sh renders entry
bash cinematic/gameplay.sh renders warp
bash cinematic/gameplay.sh renders walk
```

The script uses the development inspection mode to step the game at 30 fps. It presses the same keys a player uses. The camera eases between eye heights at the two seat transitions. A fixed random draw keeps the exit bank consistent across resumed renders. The warp take selects Vesper at 0.8 s, engages at 2 s and leaves the chair at 2.8 s. After walking forward the camera stays at the helm until arrival and recovery are complete.

Entry and Warp each use a 1920 × 1920 frame for all crops. Each aspect ratio gets the actual action prompts and course controls at its own viewport width. The sound pass schedules the game’s audio graph with an offline clock. It uses the in-game lift cue for Entry and the Sol-to-Vesper cruise time for Warp.

The square Bridge walk follows the same flight and sound timing. Its camera moves along the port side, crosses behind the helm during the jump and rounds the starboard end on the way to the glass. Edit the positions and velocities in `cinematic/walk.mjs`. The recorder checks the walking path against the game’s collision shapes and renders at 1248 × 1248 with the full lighting pass. The encoder scales to 1080 × 1080 and saves `square-walk.mp4`.

For a quick test, use `OUT=renders/test SIDE=760 node cinematic/gameplay.mjs warp 0 95 520 693 899`. These arguments are frame numbers. Keep test frames separate from final renders. The encoders write the seven gameplay files under `renders/watch/`.

To get a complete gallery without rendering, run `npm run media`. To publish your own renders, put the files in `public/watch/`, copy the widescreen opening to `public/opening.mp4`, and update the checksums in `scripts/recordings.json` for the host you control. Use H.264 with stereo AAC, the MP4 fast-start flag and the dimensions listed in the gallery. Run `npm run build`, `python3 scripts/site.py` and `node tests/gallery.mjs` to verify the site before sharing. Keep all exports out of Git.

### Music timing

Opening the doors in the walkthrough plays the local recording from 1:30.90 to 1:44 once with a 200 ms fade-in. The final 3.6 seconds fade smoothly into the ship ambience. This excerpt ships in `public/arrival.m4a`.

The opening uses an excerpt of Michael Giacchino’s “Enterprising Young Men” from the original 2009 score. The local album recording provides all the music. A separate audio reference was used to check timing. Both source MP3s stay outside Git.

The edit starts around 33.74 seconds into the album track. A pitch-preserving tempo adjustment and five crossfades align the instrumental with the first 28 seconds of the reference. The door panels move from 16.83 to 17.89 seconds, halfway open on the 17.36-second accent. The extended score repeats two beats at 32.27 seconds and uses the last drum hit from the same album track for the bow reveal. The nacelle hum, indicator chime, door motors, stops, cabin ambience and glass crossing are synthesized separately. To check the encoded music against the audio reference starting at 0:36, run `python3 cinematic/verify-sync.py "/path/to/clip.mp3" public/opening.mp4`. This measures the 39 seconds shared by the reference and the game recording.

### Additional artwork

To rebuild the Drydock texture, run `npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.5` and then `node scripts/bow.cjs`. The playable saucer uses the original height, slope and curvature. The texture changes the surface finish only.

To regenerate the procedural starfield with GCC and ImageMagick, run the following commands from the project root.

```sh
mkdir -p renders
g++ -std=c++17 -O3 -ffast-math -fopenmp scripts/sky.cpp -o renders/sky
renders/sky > renders/stars.ppm
magick renders/stars.ppm -quality 93 public/space/galaxy.webp
```
