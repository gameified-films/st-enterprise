# Contributing to Star Trek Enterprise

Please credit [gameified-films](https://github.com/gameified-films/st-enterprise) and link to this repository when sharing your version. See the [agent guide](AGENTS.md) for example credit, scene ideas and setup. A pull request lets the maintainer review a change for inclusion in the original game.

1. Fork [gameified-films/st-enterprise](https://github.com/gameified-films/st-enterprise) on GitHub, clone your fork and open the project folder.
2. Start from the current upstream `main`. For a new clone, run the commands below.

   ```sh
   git remote add upstream https://github.com/gameified-films/st-enterprise.git
   git fetch upstream
   git switch -c improve-bridge upstream/main
   npm ci
   npm run build
   npm run dev
   ```

3. Choose **Enter bridge** at [localhost:3000](http://localhost:3000). Check the doors, movement, seats, forward window and pause menu. Test your changes on the controls and screen sizes they affect. The first online build downloads the opening. Run `npm run media` for all nine [game recordings](AGENTS.md#game-recordings). With Chromium available, run `npm run offline` followed by `npm test`. Check flight changes with `node tests/warp.mjs` and sound changes with `node tests/drive-audio.mjs`.
4. Review `git diff --cached` and your commit identity before committing. Keep credentials, personal information, video exports, private audio sources, dependencies and generated builds out of the pull request. Include the source and redistribution terms for any new third-party assets.
5. Push your branch with `git push -u origin improve-bridge`. Open a pull request against **gameified-films/st-enterprise → main**. Describe the change and checks performed, mention skipped tests and include screenshots for visual changes. Follow the repository's review and branch protection rules.

This project has no license for its original code or artwork. Third-party notices still apply.
