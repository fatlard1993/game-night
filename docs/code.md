# Working on game-night

This page covers the code: running it while you change it, where things are, how these docs and their pictures are made, and who took the photos in them.

It's built with [Bun](https://bun.sh) on [@vanilla-bean/components](https://github.com/fatlard1993/vanilla-bean-components), with the shared table from [@vanilla-bean/web-game-framework](https://github.com/fatlard1993/web-game-framework).

## Running it from the code

```sh
bun install
bun run dev --port 8050 --database /tmp/games.json    # rebuilds as you edit, and reloads open pages
```

Without those options it uses the same port and library as the real one. Type `b` (or `build`) in its terminal to rebuild by hand, or `stop` to end it.

```sh
bun test
bun run lint
bun run format
bun run build    # the page, into client/build
```

`bun install` sets up a pre-push hook that runs lint and the tests.

## Where things are

```
server/
  index.js        Entry: options, the library, the password, the classics, then the framework's server
  auth.js         The password's hash, and the signed cookie a device logs in with
  table.js        Tonight's players and scores: the framework's open table, pushed to every phone
  steam.js        The Steam import, and the slow pass for covers and details after it
  database/       The JSON file, and what a game's fields may hold
  router/         The API: games and their files, the session, Steam. router.js is the one gate for the password
  utils/          The classics and their tools and covers, and storing files

client/
  Games/          The library: its toolbar, search, filters and cards, and the add, edit, Steam and login dialogs
  GamePage/       A game's page, and the editor for its rules
  Tools/          The tools. playState.js is every change to the table, applied the same on the server and in the page

scripts/
  screenshots.js  Takes the pictures in img/, of the library in screenshotScene.js
  buildSite.js    Builds README.md and docs/ into the site

site/             The docs site: its shell, its page script, and which pages it has
```

## The docs

The README is the front page and `docs/` the rest, a page to an area. Both are also the site at [fatlard1993.github.io/game-night](https://fatlard1993.github.io/game-night/). A change to what game-night does changes its page in the same commit, and its picture when it shows.

`bun run build:site` builds the site into `site/build`, and `.github/workflows/site.yml` publishes it on each push that changes the docs. The pages follow the README's Learn more list, so a new one goes there. Link between them by their `.md` paths, which work on GitHub and which the build points at the site's pages. A link to a page, section or picture that isn't there fails the build, and the tests run one.

### The pictures

`bun run screenshots` retakes every picture; `bun run screenshots game dice` only those named. It needs Chrome, or `CHROME` set to where one is.

They come from a game-night of classics and made-up games in a temporary folder, with its own build, library and port. It never opens `~/.gameNight.json`, and a game-night running from the same checkout isn't touched. A picture that would show this computer's name, user or address fails instead of being saved.

So does one that would show a cover not credited below. To show another, add it to the list: the script fetches the covers named there from Wikimedia Commons, and keeps them in `node_modules/.cache`. If Commons answers 429 it has been asked for too many at once. Wait a few minutes and run it again.

### The covers in the pictures

The photos on the cards come from Wikimedia Commons. game-night crops them to fit a card. The course map on Backyard Bolf was drawn for these docs, and that game, Harbor and Hill, and Moonlit Parcel Service are made up.

| Game | Photo | By | License |
| --- | --- | --- | --- |
| Blackjack | [BlackJackGame.jpg](https://commons.wikimedia.org/wiki/File:BlackJackGame.jpg) | Rickyar | public domain |
| BS (Cheat) | [Hand of cards.jpg](https://commons.wikimedia.org/wiki/File:Hand_of_cards.jpg) | Nayuki | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Bunco | [Three six-sided dice.jpg](https://commons.wikimedia.org/wiki/File:Three_six-sided_dice.jpg) | PierreSelim | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Canasta | [Canasta.jpg](https://commons.wikimedia.org/wiki/File:Canasta.jpg) | Roland Scheicher | public domain |
| Categories (Guggenheim) | [Example Categories game.png](https://commons.wikimedia.org/wiki/File:Example_Categories_game.png) | Lord Belbury | public domain |
| Cee-lo | [Horne dice d6.JPG](https://commons.wikimedia.org/wiki/File:Horne_dice_d6.JPG) | Arjan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Farkle | [Six Farkle dice.jpg](https://commons.wikimedia.org/wiki/File:Six_Farkle_dice.jpg) | McGeddon | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Liar's Dice | [Perudo.jpg](https://commons.wikimedia.org/wiki/File:Perudo.jpg) | Dicemanic | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Mexico (Mäxchen) | [160327 White dice 08.jpg](https://commons.wikimedia.org/wiki/File:160327_White_dice_08.jpg) | Achim Raschka | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Texas Hold'em Poker | [Holdem.jpg](https://commons.wikimedia.org/wiki/File:Holdem.jpg) | Todd Klassy | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |

Pictures here that show a CC BY-SA photo are shared under that photo's license.
