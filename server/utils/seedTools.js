import games from '../database/games';

// The seeded games' own tools, by the seed's names
// prettier-ignore
export const seedTools = {
	'Yahtzee': [{ tool: 'scorecard', preset: 'yahtzee' }, { tool: 'dice', count: 5, hold: true }],
	'Farkle': [{ tool: 'scorecard', target: 10000 }, { tool: 'dice', count: 6, hold: true }],
	"Liar's Dice": [{ tool: 'dice', count: 5 }, { tool: 'picker' }],
	'Pig': [{ tool: 'scorecard', target: 100 }, { tool: 'dice', count: 1 }],
	'Ship, Captain & Crew': [{ tool: 'scorecard' }, { tool: 'dice', count: 5, hold: true }],
	'Cee-lo': [{ tool: 'dice', count: 3 }, { tool: 'scorecard' }],
	'Threes': [{ tool: 'scorecard', lowWins: true }, { tool: 'dice', count: 5, hold: true }],
	'Mexico (Mäxchen)': [{ tool: 'dice', count: 2 }, { tool: 'scorecard', lowWins: true, label: 'Lives lost' }],
	'Craps (street)': [{ tool: 'dice', count: 2 }],
	'Bunco': [{ tool: 'scorecard', teams: true }, { tool: 'dice', count: 3 }, { tool: 'timer', seconds: 300 }],
	'Poker Dice': [{ tool: 'dice', count: 5, faces: ['9', '10', 'J', 'Q', 'K', 'A'], hold: true }, { tool: 'scorecard' }],
	'Hearts': [{ tool: 'scorecard', lowWins: true, target: 100 }],
	'Spades': [{ tool: 'scorecard', target: 500, teams: true }, { tool: 'notepad', label: 'Bids' }],
	'Euchre': [{ tool: 'scorecard', target: 10, teams: true }],
	'Oh Hell': [{ tool: 'scorecard' }, { tool: 'notepad', label: 'Bids' }],
	'Pitch (Setback)': [{ tool: 'scorecard', target: 11 }],
	'Cribbage': [{ tool: 'scorecard', target: 121 }],
	'Gin Rummy': [{ tool: 'scorecard', target: 100 }],
	'Rummy 500': [{ tool: 'scorecard', target: 500 }],
	'Canasta': [{ tool: 'scorecard', target: 5000, teams: true }],
	'Golf (card game)': [{ tool: 'scorecard', lowWins: true }],
	'Nertz': [{ tool: 'scorecard', target: 100 }],
	'Thirty-One (Scat)': [{ tool: 'scorecard', lowWins: true, label: 'Lives lost' }],
	'Blackjack': [{ tool: 'scorecard', label: 'Chips' }],
	'Mafia': [{ tool: 'picker' }, { tool: 'timer', seconds: 120 }, { tool: 'notepad' }],
	'Charades': [{ tool: 'timer', seconds: 60 }, { tool: 'scorecard', teams: true }],
	'Celebrity (Fishbowl)': [{ tool: 'timer', seconds: 60 }, { tool: 'scorecard', teams: true }],
	'Categories (Guggenheim)': [{ tool: 'timer', seconds: 180 }, { tool: 'notepad' }, { tool: 'scorecard' }],
	'Bulls and Cows (Jotto)': [{ tool: 'notepad' }],
	'Hangman': [{ tool: 'notepad' }],
	'Dots and Boxes': [{ tool: 'scorecard' }],
	'SOS': [{ tool: 'scorecard' }],
};

/**
 * Gives the seeded games their tools on an install seeded before games had any. Only a game with no tools key at all
 * is touched; null is a choice too.
 * @returns {Promise<number>} how many games were given tools
 */
export const backfillSeedTools = async () => {
	let given = 0;

	for (const game of Object.values(games.data)) {
		if (game.tools !== undefined || !Object.hasOwn(seedTools, game.name)) continue;

		await games.update({ id: game.id, update: { tools: seedTools[game.name] } });
		given++;
	}

	return given;
};
