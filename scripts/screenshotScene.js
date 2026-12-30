// The library in the docs' pictures: the classics every install starts with, three games that don't exist, and a table
// of animals keeping score
import { seed } from '../server/utils/seedGames';
import { seedTools } from '../server/utils/seedTools';

const COURSE_MAP = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500" viewBox="0 0 900 500">
	<rect width="900" height="500" fill="#5d8f4e"/>
	<path d="M90 400C230 250 260 420 400 300S560 90 790 120" fill="none" stroke="#e9dfb8" stroke-width="54" stroke-linecap="round"/>
	<path d="M90 400C230 250 260 420 400 300S560 90 790 120" fill="none" stroke="#8a7a45" stroke-width="4" stroke-dasharray="14 14"/>
	<circle cx="560" cy="380" r="64" fill="#3f6e35"/><circle cx="640" cy="410" r="44" fill="#3f6e35"/>
	<circle cx="250" cy="130" r="56" fill="#3f6e35"/>
	<circle cx="90" cy="400" r="26" fill="#20242a"/>
	<g fill="#fff" stroke="#b3372f" stroke-width="7">
		<ellipse cx="760" cy="96" rx="15" ry="30"/><ellipse cx="800" cy="84" rx="15" ry="30"/><ellipse cx="840" cy="96" rx="15" ry="30"/>
		<ellipse cx="780" cy="124" rx="15" ry="30"/><ellipse cx="820" cy="124" rx="15" ry="30"/><ellipse cx="800" cy="156" rx="15" ry="30"/>
	</g>
</svg>`;

const BOLF_RULES = `## Setup

Stand **six pins** at the far end of the yard and mark a tee at the near end.

## Play

Roll from the tee, then from wherever the ball stopped, until every pin is down. Count your rolls.

| Hazard       | Costs  |
| ------------ | ------ |
| Flower bed   | 1 roll |
| Under a bush | 2 rolls |

> [!NOTE]
> Fewest rolls after three holes wins. Loser stands the pins back up.`;

const madeUp = [
	{
		name: 'Backyard Bolf',
		setting: 'Outside',
		complexity: 'Light',
		playersMin: 2,
		playersMax: 6,
		playTimeMin: 20,
		playTimeMax: 40,
		tags: ['homemade', 'yard-game'],
		description: 'Bowling, played like golf: knock down all six pins in as few rolls as you can.',
		rules: BOLF_RULES,
		links: [{ label: 'Pin template', url: 'https://bolf.example/pins' }],
		related: ['Golf (card game)'],
		tools: [{ tool: 'scorecard', lowWins: true }],
		files: {
			map: { name: 'course-map.svg', type: 'image/svg+xml', content: COURSE_MAP },
			card: { name: 'hole-cards.txt', type: 'text/plain', content: 'Hole 1: the long way round the shed\n' },
		},
	},
	{
		name: 'Harbor and Hill',
		setting: 'Table',
		complexity: 'Heavy',
		playersMin: 2,
		playersMax: 4,
		playTimeMin: 90,
		playTimeMax: 150,
		tags: ['board-game', 'trading'],
		description: 'Two towns, one road between them, and not enough carts.',
	},
	{
		name: 'Moonlit Parcel Service',
		setting: 'Couch',
		complexity: 'Light',
		playersMin: 1,
		playersMax: 4,
		playTimeMin: 20,
		playTimeMax: 60,
		tags: ['video-game', 'co-op'],
		description: 'Deliver every parcel before the sun comes up, together or not at all.',
	},
];

export const idOf = name => name.toLowerCase().replaceAll(/[^a-z\d]+/g, '-');

/**
 * A file's name on Wikimedia Commons, with underscores
 * @param {string} url - Its address on upload.wikimedia.org, whole or a thumbnail's
 * @returns {string} The name
 */
const commonsName = url => decodeURIComponent(url.split('/').at(url.includes('/thumb/') ? -2 : -1));

/** Each game with its id, its tools, and its cover's name on Wikimedia Commons where the seed gives it one */
export const games = [
	...seed.map(({ imageSource, ...game }) => ({
		...game,
		tools: seedTools[game.name] ?? null,
		commonsFile: imageSource && commonsName(imageSource.url),
	})),
	...madeUp,
].map(game => ({ id: idOf(game.name), ...game }));

const players = ['Otter', 'Heron', 'Badger', 'Moth'];

const cells = scores =>
	Object.fromEntries(players.map((name, index) => [name, scores[index]]).filter(([, score]) => score !== null));

const sheet = {
	Ones: [3, null, 2, 3],
	Twos: [6, 8, null, 6],
	Threes: [9, 9, 6, null],
	Fours: [12, 16, 8, 12],
	Fives: [15, null, 20, 10],
	Sixes: [24, 18, null, 18],
	'Three of a kind': [null, 22, 17, null],
	'Full house': [25, null, 25, 0],
	'Small straight': [30, 30, null, 30],
	'Large straight': [null, 40, 0, null],
	Yahtzee: [null, 0, 50, null],
	Chance: [21, null, null, 19],
};

const rounds = [
	[5, 8, 0, 13],
	[0, 26, 0, 0],
	[7, 3, 12, 4],
	[2, 1, 20, 3],
];

const farkleRounds = [
	[650, 0, 500, 550],
	[0, 900, 350, 0],
	[800, 300, 0, 700],
];

/** The table partway through its night */
export const table = {
	version: 0,
	players,
	teams: ['Owls', 'Larks'],
	scores: {
		yahtzee: {
			scorecard: { sheet: Object.fromEntries(Object.entries(sheet).map(([row, scores]) => [row, cells(scores)])) },
		},
		farkle: { scorecard: { rounds: farkleRounds.map(cells) } },
		hearts: { scorecard: { rounds: rounds.map(cells) } },
	},
};
