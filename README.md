# game-night

A searchable library of games: 52-card classics, board games, video games, and homemade ones, built to answer "what should we play tonight?"

![The library: game cards with covers, setting, complexity, players, play time and tags, under a search box and filters](.github/screenshot.png)

Five people and half an hour? Filter by player count, play time, setting (`Table` / `Couch` / `Outside` / `Anywhere`), complexity, tags, and fuzzy search across names, descriptions, and tags. Filter state lives in the URL, so a filtered view is shareable.

Every game gets its own page:

- **Rules & description**: markdown, with tables, `[!NOTE]` alerts, and a side-by-side live editor
- **Pictures**: shown on the card and in a detail gallery
- **Attachments**: rulebook pdfs, reference txt/md files
- **Links**: one per line, optionally labeled (`Label | https://...`)
- **Related games**: pin them by name, the rest are suggested by tag overlap
- **Play tools**: the game's scorecard, shared by every phone at the table, and its dice, timer and notes

![The Yahtzee page: its cover, description, a Wikipedia link, the rules, and related dice and card games](.github/game.png)

<img src=".github/phone.png" alt="The library on a phone: the search box, filters scrolling in one row, and cards two across" width="300">

A fresh install seeds itself with 60+ ready-to-play classics, rules included, covers fetched in the background. Own a Steam library? Once unlocked, import it from the add button (+) with a Steam Web API key and your Steam id, vanity name or profile url: covers, descriptions, and genre tags land automatically. The key and the resolved id are kept in the database, so the next import can leave them blank.

## Tools

A game's page carries the tools it's played with, under **Play** after its tags; **All tools** there, or the dice button in the library's toolbar, opens every tool at `/tools`.

- **Score** (`scorecard`): a column per player, or per team. Free rounds added down the column, with rounds added and removed as you go, or a sheet of categories whose subtotals and bonuses fill themselves in. Under **Scoring**, the table can switch between players and teams, make the lowest total win, or set a score that ends the game. Press a name to rename it; its scores go with it
- **Dice** (`dice`): any number of any size, or dice with their own faces; with **Hold dice** on, pressed dice stay put through a roll
- **Timer** (`timer`): a countdown that beeps, buzzes and says so at zero, on whichever page is open, and keeps the screen awake while it runs
- **Notes** (`notepad`): free text, per game
- **Pick** (`picker`): a random player, or a coin flip. Every scorecard also picks who goes first

### Who sees what

The players, the teams and every game's scores belong to the table: every phone on the network sees the same ones, and anyone can change them, no admin needed. They're kept on the server in `~/.gameNight-play.json`, beside the library, and each phone keeps a copy that carries on if the server drops out. **Start a new night** on the tools page clears them all.

Dice, timers, notes and the tab last open are each phone's own.

### Setting a game's tools

A game's tools are a json list in its **Edit details** dialog, checked as it's typed. Left blank, they're chosen from its tags (`dice-game` gives dice and a scorecard; `trick-taking`, `melding` and `bidding` a scorecard; `code-breaking` notes) and the dialog says which; `[]` is none.

```json
[
	{ "tool": "scorecard", "lowWins": true, "target": 100 },
	{ "tool": "dice", "count": 6, "hold": true },
	{ "tool": "timer", "seconds": 90, "label": "Turn" }
]
```

Every tool takes a `label`, shown on its tab. The rest:

| Tool        | Setting   |                                                                           |
| ----------- | --------- | ------------------------------------------------------------------------- |
| `scorecard` | `lowWins` | the lowest total wins                                                     |
|             | `target`  | a total that ends the game                                                |
|             | `teams`   | score by the table's teams rather than its players                        |
|             | `preset`  | a ready-made sheet: `yahtzee`                                             |
|             | `rows`    | a sheet of your own (below); without it, free rounds                      |
| `dice`      | `count`   | 1 to 12, 5 if left out                                                    |
|             | `sides`   | 2 to 100, 6 if left out                                                   |
|             | `faces`   | instead of sides, the faces themselves: `["9", "10", "J", "Q", "K", "A"]` |
|             | `hold`    | start with Hold dice on                                                   |
| `timer`     | `seconds` | its length, 60 if left out                                                |

A sheet is a list of rows, each named by a `label` used once. A plain row is written in; `choices` makes it a pick from a list (`[0, 25]`), and `step` the amount its arrows move by. Two kinds fill themselves in, from rows above them only:

- `sum`: the rows it adds up, `{ "label": "Upper total", "sum": ["Ones", "Twos", "Threes"] }`
- `bonus` with `when` and `atLeast`: points earned once another row reaches a score, `{ "label": "Upper bonus", "bonus": 35, "when": "Upper total", "atLeast": 63 }`

The total adds up the written rows and the bonuses; sums are subtotals, not counted twice.

The seeded games come with tools of their own, and an install seeded before tools existed gets them on its next start.

## Usage

```sh
bun i
bun run dev # development on http://localhost:8034
bun start   # production
bun test
```

`bun i` also builds the client (`vbc-build`, into `client/build`). In development the server rebuilds it on change and reloads open pages; type `b` (or `build`) in its terminal to rebuild by hand, or `stop` to end it.

Data lives in `~/.gameNight.json` (override with `--database`); pictures and attachments in a sibling `~/.gameNight-files/` folder. Default port is `8034` (override with `--port`).

## Who can change what

Anyone on the network can browse, search, and read. Adding, editing, and deleting need an admin password, entered once per device through the padlock in the toolbar.

Set it with `--password` or `GAME_NIGHT_PASSWORD`. Leave it unset and the first run generates one and prints it to the console, once:

```sh
bun start --password 'something only you know'
```

Only the argon2 hash is stored. Changing the password logs every device out.

Run it as a background service:

```sh
bun run service:enable  # systemd user unit on linux, launchd agent on macos
bun run deploy          # rebuild and restart the service after pulling changes
```

The service comes from the component library's `vbc-service`. On macOS its agent is labelled `com.vanilla-bean.game-night`; a Mac still running the old `com.justfatlard.game-night` agent unloads that first (`launchctl unload ~/Library/LaunchAgents/com.justfatlard.game-night.plist`).

## Stack

- [Bun](https://bun.sh) server on the component library's app kit (`serve`, `requestMatch`, `crudRoutes`, `handleExit`, `devConsole`)
- [lowdb](https://github.com/typicode/lowdb) JSON database, through the app kit's `openDatabase` and `createStore`
- [@vanilla-bean/components](https://www.npmjs.com/package/@vanilla-bean/components) UI
- [@vanilla-bean/hypertether](https://www.npmjs.com/package/@vanilla-bean/hypertether) client data layer, re-exported by the component library (the games are a `resource()`; `failureReason()` words a failed load)
