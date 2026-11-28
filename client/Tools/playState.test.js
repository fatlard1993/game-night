import { describe, expect, test } from 'bun:test';

import { applyPlayOps, emptyPlay, toolScores } from './playState';

const start = () => applyPlayOps(emptyPlay(), [{ op: 'players', value: ['Ana', 'Ben'] }]);

describe('applyPlayOps', () => {
	test('cells land without disturbing their neighbours, and a null clears one', () => {
		let state = start();

		state = applyPlayOps(state, [
			{ op: 'cell', scope: 'g', tool: 'scorecard', round: 1, name: 'Ana', value: 5 },
			{ op: 'cell', scope: 'g', tool: 'scorecard', round: 1, name: 'Ben', value: 3 },
			{ op: 'cell', scope: 'g', tool: 'scorecard', row: 'Ones', name: 'Ana', value: 2 },
		]);
		state = applyPlayOps(state, [{ op: 'cell', scope: 'g', tool: 'scorecard', round: 1, name: 'Ben', value: null }]);

		expect(state.scores.g.scorecard.rounds).toEqual([{}, { Ana: 5 }]);
		expect(state.scores.g.scorecard.sheet).toEqual({ Ones: { Ana: 2 } });
	});

	test('the state given is left as it was', () => {
		const state = start();

		applyPlayOps(state, [{ op: 'cell', scope: 'g', tool: 'scorecard', round: 0, name: 'Ana', value: 1 }]);

		expect(state.scores).toEqual({});
	});

	test("a rename carries the player's scores in every game", () => {
		let state = applyPlayOps(start(), [
			{ op: 'cell', scope: 'a', tool: 'scorecard', round: 0, name: 'Ben', value: 4 },
			{ op: 'cell', scope: 'b', tool: 'scorecard', row: 'Chance', name: 'Ben', value: 20 },
		]);

		state = applyPlayOps(state, [{ op: 'rename', list: 'players', from: 'Ben', to: 'Benny' }]);

		expect(state.players).toEqual(['Ana', 'Benny']);
		expect(state.scores.a.scorecard.rounds[0]).toEqual({ Benny: 4 });
		expect(state.scores.b.scorecard.sheet.Chance).toEqual({ Benny: 20 });
	});

	test('a new night clears everyone and everything', () => {
		const state = applyPlayOps(start(), [{ op: 'reset' }]);

		expect(state).toMatchObject({ players: [], teams: [], scores: {} });
	});

	test.each([
		[[{ op: 'players', value: ['__proto__'] }], "can't be a name"],
		[[{ op: 'players', value: ['Ana', 'Ana'] }], 'used once'],
		[[{ op: 'players', value: ['Line\nbreak'] }], 'one line'],
		[[{ op: 'cell', scope: 'g', tool: 'scorecard', round: 0, name: 'Ana', value: 'lots' }], 'A score is a number'],
		[[{ op: 'cell', scope: '../x', tool: 'scorecard', round: 0, name: 'Ana', value: 1 }], 'Expected a scope'],
		[[{ op: 'rename', list: 'players', from: 'Ana', to: 'Ben' }], 'already playing'],
		[[{ op: 'drop-tables' }], 'Unknown change'],
	])('%j is refused', (changes, message) => {
		expect(() => applyPlayOps(start(), changes)).toThrow(message);
	});
});

describe('toolScores', () => {
	test('a tool never scored has one empty round and an empty sheet', () => {
		expect(toolScores(emptyPlay(), 'g', 'scorecard')).toEqual({ rounds: [{}], sheet: {}, settings: undefined });
	});
});
