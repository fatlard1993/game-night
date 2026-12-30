# The tools at the table

This page covers keeping score, rolling, timing and taking notes, what each phone shares with the rest, and choosing which tools a game has.

A game's tools are on its page, under **Play**. **All tools** beside them, or the dice in the library's toolbar, opens one of each, for a game that isn't in the library.

## Score

Name the players once and every scorecard has them, tonight, in every game. Press a name in the table to change it, and its scores go with it.

There are two kinds of scorecard. Most games add a row for each round:

<img src="../img/rounds.png" alt="Hearts on a phone: four rounds of scores, with the lowest total leading and 100 ending the game" width="300">

Yahtzee has a sheet, where the subtotals and the bonus fill themselves in:

![A Yahtzee sheet partway through a game: four players, the upper bonus of 35 earned by one of them, and that player leading with 180](../img/sheet.png)

A blank cell counts as nothing. The line underneath says who's ahead, and when someone has won.

**Scoring** changes how this game is won: score by teams instead of players, let the lowest total win, or set a total that ends the game.

**Pick who goes first** picks a player for you. **Clear scores** empties the card, and it and a removed round can be undone for twelve seconds.

## Dice

![Five dice with the two fours held, and controls for how many dice, how many sides, and holding them](../img/dice.png)

One to twelve dice, from a d4 to a d100. With **Hold dice** on, press a die to keep it through the next roll.

## Timer

![The timer counting down from a minute, on the page with every tool](../img/timer.png)

It counts down, then beeps, vibrates on phones that can, and says which game's time is up. It does that on any page of game-night, not only the one it was started on. Browsers allow the beep only once you've pressed something on the page.

It also tries to keep the screen awake while it runs. Browsers allow that only on `localhost` or over `https`, so a phone that opened `http://` and an address goes to sleep as it always does. Set the phone to stay awake if you're timing on it.

## Notes and Pick

**Notes** is a blank pad for each game: bids, guesses, who owes whom. **Pick** picks one of the players, or flips a coin.

## What's shared

| Everyone at the table sees      | Only on your phone        |
| ------------------------------- | ------------------------- |
| the players and the teams       | dice                      |
| every scorecard and its Scoring | timers                    |
|                                 | notes, and what Pick said |
|                                 | which tool you had open   |

Anyone can change what's shared, with no password. Two people can write in different cells at the same time.

If the connection drops, keep scoring. The phone holds your changes and sends them when it's back.

**Start a new night**, on the page with every tool, clears the players, the teams and all the scores, on every phone. It asks first, and it can't be undone.

## Choosing a game's tools

Most games don't need this. The classics come with theirs, and a game that doesn't say gets them from its tags:

| Tag                                  | Tools              |
| ------------------------------------ | ------------------ |
| `dice-game`                          | scorecard and dice |
| `trick-taking`, `melding`, `bidding` | scorecard          |
| `code-breaking`                      | notes              |

To choose them yourself, write a list in **Tools** under [Edit details](library.md#its-details). It's JSON, and the box says what's wrong with it as you leave it. `[]` means no tools.

```json
[
	{ "tool": "scorecard", "lowWins": true, "target": 100 },
	{ "tool": "dice", "count": 6, "hold": true },
	{ "tool": "timer", "seconds": 90, "label": "Turn" }
]
```

The tools are `scorecard`, `dice`, `timer`, `notepad` and `picker`, ten at most, and a game can have two of a kind. Any of them takes a `label`, the name on its tab. The other settings:

| Tool        | Setting   | What it does                                                              |
| ----------- | --------- | ------------------------------------------------------------------------- |
| `scorecard` | `lowWins` | `true`: the lowest total wins                                             |
|             | `target`  | a total that ends the game                                                |
|             | `teams`   | `true`: score by team                                                     |
|             | `preset`  | a ready-made sheet; `yahtzee` is the only one                             |
|             | `rows`    | a sheet of your own, below                                                |
| `dice`      | `count`   | how many, 1 to 12; 5 if left out                                          |
|             | `sides`   | 2 to 100; 6 if left out                                                   |
|             | `faces`   | what's on the faces instead of numbers: `["9", "10", "J", "Q", "K", "A"]` |
|             | `hold`    | `true`: start with **Hold dice** on                                       |
| `timer`     | `seconds` | how long; 60 if left out                                                  |

### A sheet of your own

`rows` is a list, each row with a `label` no other row has. A plain row is a number you write in. Three things change that:

- `choices` makes it a pick from a list: `{ "label": "Full house", "choices": [0, 25] }`
- `step` is how much its arrows add: `{ "label": "Yahtzee bonus", "step": 100 }`
- `sum` or `bonus` fills it in from rows above it

```json
[
	{
		"tool": "scorecard",
		"rows": [
			{ "label": "Ones" },
			{ "label": "Twos" },
			{ "label": "Upper total", "sum": ["Ones", "Twos"] },
			{ "label": "Upper bonus", "bonus": 35, "when": "Upper total", "atLeast": 9 }
		]
	}
]
```

A `bonus` row is worth its points once the row named in `when` reaches `atLeast`. The total at the bottom adds the rows you write in and the bonuses. A `sum` is a subtotal and isn't counted twice.
