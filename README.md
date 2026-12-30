# game-night

A searchable library of your games that answers "what should we play tonight?", with the rules and the score sheet on the same page.

<p align="center"><a href="https://fatlard1993.github.io/game-night/"><img src="img/read-the-docs.svg" alt="Read the docs at fatlard1993.github.io/game-night" width="360"></a></p>

![The library: a search box and filters over cards for games from 20 Questions to Cee-lo, each with a cover, where it's played, how many players, how long it takes, and its tags](img/screenshot.png)

It holds card games, board games, video games, and the ones you made up. It's a small app you run on one computer, and everyone at the table opens it on their own phone.

## What it does

### Finds one that fits

Five people and half an hour? Filter by players, length, place, complexity and tags, and search by whatever you half remember. A filtered view has its own address, so you can send it to someone.

![Five players, under 30 minutes, and a search for "blufing", spelled wrong: five bluffing games are found, Texas Hold'em Poker first](img/search.png)

More in [Finding a game](docs/finding.md).

### Keeps the rules with the game

Every game has a page: its rules, pictures, attachments, links, and games like it. It starts with 62 classics, from Hearts to Charades, rules included. You add the rest.

![The Farkle page: a scorecard for four players after three rounds, a photo of six dice, and the rules](img/game.png)

More in [Keeping the library](docs/library.md).

### Keeps score on every phone

A game's page has the tools it's played with: a scorecard, dice, a timer, notes. The scorecard is the whole table's. Anyone can write in it, and every phone sees it change.

<img src="img/rounds.png" alt="Hearts on a phone: four rounds of scores, with the lowest total leading and 100 ending the game" width="300">

More in [The tools at the table](docs/tools.md).

## Get it

Needs [Bun](https://bun.sh).

```sh
git clone https://github.com/fatlard1993/game-night.git
cd game-night
bun install
bun start --password 'something only you know'    # http://localhost:8034
```

The password is for adding and editing games. Press the padlock and type it once on each device you edit from. Leave the option out and the first start makes up a password and prints it.

**Keep it at home.** Anyone on your network can look through the library and change the scores, with no login. [Who can change what](docs/running.md#who-can-change-what) says more.

## Learn more

Every page, also as a site at [fatlard1993.github.io/game-night](https://fatlard1993.github.io/game-night/):

- [Finding a game](docs/finding.md): the filters, the search, and sharing what you found.
- [Keeping the library](docs/library.md): adding games, writing rules, pictures, and importing from Steam.
- [The tools at the table](docs/tools.md): scores, dice, timers and notes, and choosing a game's own.
- [Running it](docs/running.md): options, the password, who can change what, and your files.
- [Working on game-night](docs/code.md): the code, how these docs are made, and credits for the covers in the pictures.

## License

[MIT](LICENSE). A personal tool, shared as is.
