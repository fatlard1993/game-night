import { describe, expect, test } from 'bun:test';

import { roundTotals, sheetColumn, standings } from './scoring';
import { PRESETS } from './toolSpecs';

describe('sheetColumn', () => {
	const rows = PRESETS.yahtzee.rows;

	test('the upper bonus is earned at 63 and counted once in the total', () => {
		const entries = {
			Ones: { A: 3 },
			Twos: { A: 6 },
			Threes: { A: 9 },
			Fours: { A: 12 },
			Fives: { A: 15 },
			Sixes: { A: 18 },
		};
		const { values, total } = sheetColumn(rows, entries, 'A');

		expect(values['Upper total']).toBe(63);
		expect(values['Upper bonus']).toBe(35);
		expect(total).toBe(63 + 35);
	});

	test('short of it, no bonus; blanks count as nothing', () => {
		const { values, total } = sheetColumn(rows, { Sixes: { A: 30 }, Chance: { A: 22 } }, 'A');

		expect(values['Upper bonus']).toBe(0);
		expect(total).toBe(52);
	});

	test("one player's column doesn't read another's", () => {
		expect(sheetColumn(rows, { Chance: { A: 20, B: 5 } }, 'B').total).toBe(5);
	});
});

describe('roundTotals', () => {
	test('adds each player down the rounds, a blank as 0', () => {
		expect(roundTotals([{ A: 5, B: 2 }, { A: 1 }], ['A', 'B', 'C'])).toEqual({ A: 6, B: 2, C: 0 });
	});
});

describe('standings', () => {
	test('the highest leads, ties share it', () => {
		expect(standings({ A: 4, B: 9, C: 9 })).toEqual({ leaders: ['B', 'C'], over: false });
	});

	test('with lowWins the lowest leads, and reaching the target ends it', () => {
		expect(standings({ A: 101, B: 40 }, { lowWins: true, target: 100 })).toEqual({ leaders: ['B'], over: true });
	});

	test('nobody leads before a score is written', () => {
		expect(standings({ A: 0, B: 0 }, { started: false }).leaders).toEqual([]);
	});
});
