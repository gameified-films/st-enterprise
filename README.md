# Star Trek Enterprise

**[Play Star Trek Enterprise](https://star-trek-enterprise.mensajay.chatgpt.site)** · [Watch First Light in widescreen (42 seconds)](https://star-trek-enterprise.mensajay.chatgpt.site/films/)

Step out of the turbolift, explore the stations and take the captain’s chair in this unofficial 3D walkthrough of the 2009 Enterprise bridge.

![The Enterprise above Earth on the launch screen, with Play opening and Enter bridge controls](docs/launch.jpg)

## Run locally

With Node.js 22.12+ or 24 and a WebGL 2 browser, run the following from the project folder.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Enter bridge**. Press **E** to open the doors and **WASD** to move. The walkthrough works without the optional film and music.

## Edit the experience

Point Astra or another coding agent to the [live site](https://star-trek-enterprise.mensajay.chatgpt.site/), its [agent index](https://star-trek-enterprise.mensajay.chatgpt.site/llms.txt) or [AGENTS.md](AGENTS.md). The guide covers forking, setup without film files, scene examples, tests and credit.

Example request

> Read the contributor guide, help me start a fork and make a sunset version of the forward view. Keep the bridge geometry and controls intact. Show me the result from the captain’s chair and explain how to contribute the change back.

## Contributing

Fork the repository, create a branch, test your changes and open a pull request to `main`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Please credit [gameified-films](https://github.com/gameified-films/st-enterprise) and link to this project when sharing it.

- Planet and sky maps by [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [sources and adaptations](public/space/CREDITS.txt).
- Built with [Three.js](public/THREE-LICENSE.txt). The live edition features “Enterprising Young Men” by Michael Giacchino from *Star Trek* (2009). The recordings and films are excluded from the repository.
- Star Trek belongs to its respective rights holders. The original project code and artwork have no license. Third-party terms still apply.
