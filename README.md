# First Light · Enterprise Bridge

**[Play Star Trek Enterprise](https://star-trek-enterprise.mensajay.chatgpt.site)**

An unofficial Three.js walkthrough of the 2009 Enterprise bridge. Version 8 uses the Drydock finish on the original saucer geometry. The editable room and controls are in `src/`, the film cameras and ship model in `cinematic/`, and the hosted gallery and player in `site/`.

## Run locally

Use Node.js 22.12+ or 24 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Enter bridge**. Press **E** to open the doors or use a chair. Move with **WASD**, look with the mouse, toggle pointer lock with **P**, and pause with **Esc**. Press **8** for the forward window.

Run `npm run build` to create `dist/` and `npm run preview` to serve it. The game works without local media. The opening and door music will be unavailable, and the browser may report missing media requests.

## Optional media and tests

Supply your own cleared files locally before building. Keep recordings and rendered films out of Git.

- `public/opening.mp4` is the 42-second intro (H.264/AAC, 1920 × 864, 24 fps).
- `public/arrival.m4a` is the 13.1-second AAC door cue with fades.
- With both files present, run `npm run offline` to create a standalone walkthrough, then `npm test` to exercise navigation, seating, controls and playback. Set `CHROMIUM_PATH` if Chromium is outside `/usr/bin/chromium`.

For the gallery edition, add the six MP4 files in `public/watch/` using `wide`, `square` and `portrait` with suffixes `-28.mp4` and `-42.mp4`. The widescreen 42-second file doubles as the opening. Include the door cue, then run `npm run build && python3 scripts/site.py` with a fresh output path. Serve the resulting `build/` folder at the web root. This step prepares files locally and never publishes them.

See [Rendering First Light](docs/rendering.md) for camera captures, film assembly, music timing and artwork generation. The live edition uses Michael Giacchino’s “Enterprising Young Men” from *Star Trek* (2009). No soundtrack or movie clips are included.

## Contributing

Please credit [gameified-films](https://github.com/gameified-films/st-enterprise) and link to the project when sharing it. To propose a change, fork the repository, create a branch, test your work and open a pull request to `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the steps.

No license has been granted for the original project code or artwork. Third-party materials retain their existing terms.

## Credits

Planet and sky maps by [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [sources and adaptations](public/space/CREDITS.txt) and the [Three.js notice](public/THREE-LICENSE.txt). Star Trek belongs to its respective rights holders.
