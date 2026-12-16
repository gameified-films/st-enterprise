# USS Enterprise

**[Play USS Enterprise](https://uss-enterprise.mensajay.chatgpt.site)** · [Watch or download the game recordings](https://uss-enterprise.mensajay.chatgpt.site/films/)

Step out of the turbolift, explore the stations and take the captain’s chair in this unofficial 3D walkthrough of the 2009 Enterprise bridge.

![The Enterprise above Earth on the launch screen, with Play opening and Enter bridge controls](docs/launch.jpg)

## Run locally

With Node.js 22.12+ or 24 and a WebGL 2 browser, run the following from the project folder.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Enter bridge**. Press **E** to open the doors and **WASD** to move. To try warp, use **2** to approach the captain’s chair, **E** to sit, **[** or **]** to choose a course and **J** to engage. Stand up with **E** at any time. Only the captain’s chair can issue or cancel a course.

Scroll or press **+** and **−** to zoom. Press **0** or **Numpad 0** to restore the default field of view for your current position.

### Destinations

Travel between Earth, Asterion’s rings, the ice moon Neris, the twin suns of Vesper, Umbra’s black hole, Lyra’s spiral galaxy and Caelum’s pulsar. Longer routes extend the cruise between the two warp effects. Reduced motion suppresses the camera roll and recoil.

The windshield charts your destination from selection through arrival. Press **G** to hide or show the glass display. Only Neris and Lyra have nebula crossings. Try Sol to Neris to fly through the clouds, or visit Umbra for a clear view of the black hole. Return trips vary your angle and elevation above the saucer.

### Game audio and recordings

The repository includes all ten original WAVs, the sound synthesis scripts and the 13.1-second music cue that plays when the lift opens. Both direct clones and forks get these with Git.

The MP4s are recordings of the game, captured with scripted cameras. On first use, `npm run dev` or `npm run build` downloads the opening from the [live site](https://uss-enterprise.mensajay.chatgpt.site/films/) and verifies it before saving it as `public/opening.mp4`. Local replacements take precedence. Set `BRIDGE_MEDIA=off` to skip the download. The bridge, warp and in-game audio work without a video.

The gallery has three recordings in widescreen, square and Reels formats, plus a second square take of the Vesper flight.

| Recording | Length | What happens |
| --- | --- | --- |
| [First Light](https://uss-enterprise.mensajay.chatgpt.site/films/?cut=42) | 42 s | Approach the ship, tour the bridge and fly out over the saucer. |
| [Entry](https://uss-enterprise.mensajay.chatgpt.site/films/?cut=14) | 14 s | Open the lift, walk to the captain’s chair and sit down. |
| [Warp](https://uss-enterprise.mensajay.chatgpt.site/films/?cut=30) | 30 s | Set a course for Vesper, stand up and watch the turn and arrival from the helm. |
| [Bridge walk](https://uss-enterprise.mensajay.chatgpt.site/films/?format=square&cut=walk) | 30 s | Walk around the helm during warp and approach the windscreen as Vesper comes into view. Square only. |

Run `npm run media` to fetch all ten MP4s for a local gallery. Then use `npm run build` and `python3 scripts/site.py` with an empty output path to create `build/`. The recordings stay in ignored folders. Each download is checked against `scripts/recordings.json`.

See [Recording and sound tools](docs/rendering.md) for the capture workflow and credits.

## Edit the experience

Point Astra or another coding agent to the [live site](https://uss-enterprise.mensajay.chatgpt.site/), its [agent index](https://uss-enterprise.mensajay.chatgpt.site/llms.txt) or [AGENTS.md](AGENTS.md). The guide covers forking, media setup, scene examples, tests and credit.

Example request

> Read the contributor guide, help me start a fork and make a sunset version of the forward view. Keep the bridge geometry and controls intact. Show me the result from the captain’s chair and explain how to contribute the change back.

## Contributing

Fork the repository, create a branch, test your changes and open a pull request to `main`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Please credit [gameified-films](https://github.com/gameified-films/uss-enterprise) and link to this project when sharing it.

- Planet and sky maps by [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [sources and adaptations](public/space/CREDITS.txt).
- Built with [Three.js](public/THREE-LICENSE.txt). The live edition features “Enterprising Young Men” by Michael Giacchino from the original 2009 score. The included entrance cue is an excerpt. The full album track, source uploads and exported videos stay outside Git. Rights to the music remain with the rights holders.
- All third-party names, designs and music belong to their respective rights holders. The original project code and artwork have no license. Third-party terms still apply.
