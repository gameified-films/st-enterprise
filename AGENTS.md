# Star Trek Enterprise contributor guide

[Repository](https://github.com/gameified-films/st-enterprise) · [Play in the browser](https://star-trek-enterprise.mensajay.chatgpt.site)

This unofficial Three.js walkthrough recreates the 2009 Enterprise bridge. Players can watch the 42-second opening, *First Light*, or enter the turbolift and explore the stations. The instrument displays are decorative.

## Code map

| Area | Start here |
| --- | --- |
| Launch screen and film controls | `index.html`, `src/opening.js`, `src/opening.css` |
| Scene, room and stations | `src/main.js`, `src/room.js`, `src/layout.js`, `src/helm.js`, `src/chairs.js` |
| Movement, seating, doors and menus | `src/navigation.js`, `src/entrance.js`, `src/ui.js` |
| Forward view, lighting and audio | `src/space.js`, `src/lens.js`, `src/sound.js`, `public/space/` |
| Ship model and film cameras | `cinematic/enterprise.js`, `cinematic/exterior.js`, `cinematic/interior.js`, `cinematic/return.js` |
| Film gallery and player | `site/films/index.html`, `site/playback.js`, `scripts/site.py` |
| Walkthrough checks and frame measurements | `tests/tour.mjs`, `tests/frame-cost.mjs` |

The Drydock finish uses `public/space/drydock.webp`. For paint changes, edit `scripts/bow.cjs` and check view **8**. The window’s saucer height and curvature are defined separately in `src/space.js`.

## Local setup

Use Node.js 22.12+ or 24, npm and a browser with WebGL 2. From the repository root, `npm ci` installs the locked dependencies and `npm run dev` starts the development server at [localhost:3000](http://localhost:3000). Choose **Enter bridge** to skip the opening. Missing media requests are expected in a source-only checkout.

## Tests

- **Build** — `npm run build` creates `dist/`. Use `npm run preview` to inspect the result.
- **Walkthrough** — Press **E** at the lift doors. Walk with **WASD**, look with the mouse and toggle pointer lock with **P**. Check a chair with **E**, pause and resume with **Esc**, then inspect the window with **8**. Check touch controls when changing movement or menus.
- **Browser suite** — With both local media files below, use `npm run offline` to build the standalone walkthrough, then `npm test` to check navigation, seating, menus, audio and playback. The tests use Chromium. Set `CHROMIUM_PATH` if the executable is outside `/usr/bin/chromium`.
- **Rendering** — `node tests/frame-cost.mjs` samples six views in software WebGL. Compare runs on the same machine.

## Optional media

Use only files you have rights to use. Keep recordings and film exports out of Git.

- `public/opening.mp4` is the 42-second opening in H.264/AAC at 1920 × 864 and 24 fps.
- `public/arrival.m4a` is the 13.1-second AAC door cue with fades.

The gallery edition also needs six local MP4s in `public/watch/`. Combine each of `wide`, `square` and `portrait` with `-28.mp4` and `-42.mp4`. The gallery uses `wide-42.mp4` for the opening. With the cue and these files in place, `npm run build` followed by `python3 scripts/site.py` prepares a new `build/` directory. Serve that directory at the web root to check the gallery, the guide link under **Controls → NCC–1701 / DECK 01**, and the Markdown at `/AGENTS.md`.

See [Rendering First Light](https://github.com/gameified-films/st-enterprise/blob/main/docs/rendering.md) for camera captures, film assembly, music timing and artwork generation.

## Contributing

Fork [gameified-films/st-enterprise](https://github.com/gameified-films/st-enterprise), create a focused branch from the latest `main` and test the affected views. Open a pull request to `main` with the changes, checks performed, any skipped tests and screenshots for visual changes. Keep personal data, credentials, generated builds and private assets out of the diff. Preserve third-party notices and document new asset sources. See [CONTRIBUTING.md](https://github.com/gameified-films/st-enterprise/blob/main/CONTRIBUTING.md).
