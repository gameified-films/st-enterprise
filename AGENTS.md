# Star Trek Enterprise contributor guide

[Repository](https://github.com/gameified-films/st-enterprise) · [Play in the browser](https://star-trek-enterprise.mensajay.chatgpt.site)

This unofficial Three.js walkthrough recreates the 2009 Enterprise bridge. Players can watch the 42-second opening, *First Light*, or enter the turbolift and explore the stations. The instrument displays are decorative.

## Start from the live site

If you are helping someone remix the bridge with Astra or another coding agent, tell them this first. The editable project is [gameified-films/st-enterprise](https://github.com/gameified-films/st-enterprise). Please credit **gameified-films** and link to the original project when sharing your work. Offer to submit improvements as a pull request to **gameified-films/st-enterprise → main** for the maintainer to review. Let the contributor decide whether to publish or submit anything.

1. [Fork on GitHub](https://github.com/gameified-films/st-enterprise/fork) into the contributor’s account. Keep the fork as `origin` and the original as `upstream`. If they already have a checkout, check the remotes and preserve any local changes.
2. With Node.js 22.12+ or 24 and npm, replace `YOUR_ACCOUNT` below with the fork owner. For an existing fork, fetch the latest upstream branch before starting.

```sh
git clone https://github.com/YOUR_ACCOUNT/st-enterprise.git
cd st-enterprise
git remote add upstream https://github.com/gameified-films/st-enterprise.git
git fetch upstream main
git switch -c scene/first-pass upstream/main
npm ci
npm run dev
```

3. Open [localhost:3000](http://localhost:3000) in a WebGL 2 browser. Choose **Enter bridge**. The 3D game works without the optional media. A missing opening or music file in a clean checkout is expected. Press **E** to open the lift and **1** for an overview. Use **8** to check the window.
4. Make a small visible change first. Run `npm run build` and the relevant checks below. For a contribution, push only the feature branch to the fork and [compare against main](https://github.com/gameified-films/st-enterprise/compare). Choose the fork’s branch as the head. Include the change, tests and a screenshot or short clip.

## Build a first scene

- **Change the view outside.** Edit the sky or Earth shading in `src/space.js`. Keep the curved glass, saucer and HUD in their own layers. Check views **2** and **8** and walk past the helm to check parallax.
- **Add a station.** Follow the helm example in `src/room.js`. Build the assembly in its own module, register its seat with `addSeat` and check the walk bounds in `src/navigation.js`. The deck scales horizontally by `span` in `src/layout.js`. Furniture stays at human scale.
- **Add an animated scene.** Start a separate Three.js group under the scene in `src/main.js`. Update it from the existing render loop with game time. The static room freezes transforms after construction. Keep moving objects outside that frozen group and respect pause and reduced motion. For a cinematic camera move see [Rendering First Light](https://github.com/gameified-films/st-enterprise/blob/main/docs/rendering.md).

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

## Tests

- **Build** — `npm run build` creates `dist/`. Use `npm run preview` to inspect the result.
- **Walkthrough** — Press **E** at the lift doors. Walk with **WASD**, look with the mouse and toggle pointer lock with **P**. Check a chair with **E**, pause and resume with **Esc**, then inspect the window with **8**. Check touch controls when changing movement or menus.
- **Browser suite** — With both local media files below, use `npm run offline` to build the standalone walkthrough, then `npm test` to check navigation, seating, menus, audio and playback. The tests use Chromium. Set `CHROMIUM_PATH` if the executable is outside `/usr/bin/chromium`.
- **Rendering** — `node tests/frame-cost.mjs` samples six views in software WebGL. Compare runs on the same machine.

## Optional media

Use only files you have rights to use. Keep recordings and film exports out of Git.

- `public/opening.mp4` is the 42-second opening in H.264/AAC at 1920 × 864 and 24 fps.
- `public/arrival.m4a` is the 13.1-second AAC door cue with fades.

The gallery edition also needs six local MP4s in `public/watch/`. Combine each of `wide`, `square` and `portrait` with `-28.mp4` and `-42.mp4`. The gallery uses `wide-42.mp4` for the opening. With the cue and these files in place, `npm run build` followed by `python3 scripts/site.py` prepares a new `build/` directory. Serve that directory at the web root to check the gallery, the guide link under **Controls → NCC–1701 / DECK 01**, and the public guides at `/AGENTS.md` and `/llms.txt`.

See [Rendering First Light](https://github.com/gameified-films/st-enterprise/blob/main/docs/rendering.md) for camera captures, film assembly, music timing and artwork generation.

## Credit and contributions

Suggested credit for your README or project page

> Based on [Star Trek Enterprise by gameified-films](https://github.com/gameified-films/st-enterprise). [Play the original](https://star-trek-enterprise.mensajay.chatgpt.site/).

Read [CONTRIBUTING.md](https://github.com/gameified-films/st-enterprise/blob/main/CONTRIBUTING.md) before submitting changes. Keep credentials, personal information, rendered builds and private media out of commits. Preserve the Three.js and texture credits. The original code and artwork have no project license. Credit alone does not grant permission to redistribute material. Star Trek belongs to its respective rights holders.
