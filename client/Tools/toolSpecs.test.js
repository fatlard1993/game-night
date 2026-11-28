import { describe, expect, test } from 'bun:test';

import { PRESETS, normalizeTools, parseTools, serializeTools, toolsForGame } from './toolSpecs';

describe('normalizeTools', () => {
	test('nothing is the tag-chosen default; an empty list is a choice of none', () => {
		expect(normalizeTools(undefined)).toBeNull();
		expect(normalizeTools(null)).toBeNull();
		expect(normalizeTools([])).toEqual([]);
	});

	test('each tool gets its defaults', () => {
		expect(normalizeTools([{ tool: 'dice' }, { tool: 'timer' }, { tool: 'notepad' }])).toEqual([
			{ tool: 'dice', count: 5, sides: 6 },
			{ tool: 'timer', seconds: 60 },
			{ tool: 'notepad' },
		]);
	});

	test('dice with faces have no sides', () => {
		expect(normalizeTools([{ tool: 'dice', count: 2, faces: ['A', 'K', 9], hold: true }])).toEqual([
			{ tool: 'dice', count: 2, faces: ['A', 'K', '9'], hold: true },
		]);
	});

	test.each([
		[{ tools: 'dice' }, 'Tools must be a list'],
		[[{ tool: 'spinner' }], 'Tool 1: "tool" must be one of'],
		[[{ tool: 'dice', count: 40 }], 'Tool 1 (dice): count must be a whole number from 1 to 12'],
		[[{ tool: 'timer', seconds: 1.5 }], 'Tool 1 (timer): seconds must be a whole number'],
		[[{ tool: 'scorecard', preset: 'monopoly' }], 'no preset named "monopoly"'],
		[[{ tool: 'scorecard', rows: [{ label: 'A' }, { label: 'A' }] }], '"A" is already a row'],
		[[{ tool: 'scorecard', rows: [{ label: 'Total', sum: ['A'] }, { label: 'A' }] }], `"A" isn't a row above`],
		[[{ tool: 'scorecard', rows: [{ label: 'A' }, { label: 'Bonus', bonus: 5, when: 'A' }] }], 'needs "atLeast"'],
		[
			[{ tool: 'scorecard', lowwins: true }],
			'"lowwins" isn\'t a setting (there are label, preset, rows, lowWins, target, teams)',
		],
		[[{ tool: 'scorecard', rows: [{ label: 'A', goal: 5 }] }], 'row 1: "goal" isn\'t a setting'],
		[[{ tool: 'scorecard', preset: 'yahtzee', rows: [{ label: 'A' }] }], 'give one or the other'],
		[[{ tool: 'scorecard', preset: ['yahtzee'] }], 'no preset named'],
		[[{ tool: 'scorecard', rows: [{ label: '__proto__' }] }], "can't be a label"],
		[[{ tool: 'scorecard', rows: [{ label: 'A' }, { label: 'Sub\ntotal', sum: ['A'] }] }], 'labels are one line'],
		[[{ tool: 'dice', faces: Array.from({ length: 30 }, (_, index) => String(index)) }], 'faces must list 2 to 20'],
		[Array.from({ length: 11 }, () => ({ tool: 'timer' })), '10 tools at most'],
	])('%j is refused, saying why', (value, message) => {
		expect(() => normalizeTools(value)).toThrow(message);
	});

	test('every preset is a sheet the normalizer accepts', () => {
		for (const [name, { rows }] of Object.entries(PRESETS)) {
			expect(() => normalizeTools([{ tool: 'scorecard', rows }]), name).not.toThrow();
		}
	});
});

describe('toolsForGame', () => {
	test("a game's own list wins over its tags, with presets resolved", () => {
		const [scorecard] = toolsForGame({ tags: ['party'], tools: [{ tool: 'scorecard', preset: 'yahtzee' }] });

		expect(scorecard.preset).toBe('yahtzee');
		expect(scorecard.rows).toBe(PRESETS.yahtzee.rows);
	});

	test('without one, the tags choose, scores first', () => {
		expect(toolsForGame({ tags: ['party', 'dice-game'] }).map(spec => spec.tool)).toEqual(['scorecard', 'dice']);
	});

	// A bare card-game or party says nothing about what the game is scored with; tools on War or Truth or Dare were noise
	test('tags that say nothing about play give nothing', () => {
		expect(toolsForGame({ tags: ['card-game', 'party', 'speed', 'kids', 'paper-and-pen'] })).toEqual([]);
	});

	test('a game that chose no tools gets none, whatever its tags', () => {
		expect(toolsForGame({ tags: ['dice-game'], tools: [] })).toEqual([]);
	});

	test('a broken list falls back to the tags', () => {
		expect(toolsForGame({ tags: ['code-breaking'], tools: [{ tool: 'nope' }] })).toEqual([{ tool: 'notepad' }]);
	});
});

describe('the Tools field text', () => {
	test('blank is the default and round-trips as blank', () => {
		expect(parseTools('  ')).toBeNull();
		expect(serializeTools(null)).toBe('');
	});

	test('a list round-trips', () => {
		const tools = [{ tool: 'timer', seconds: 90 }];

		expect(parseTools(serializeTools(tools))).toEqual(tools);
	});

	test('text that is not json says so', () => {
		expect(() => parseTools('[{ tool: dice }]')).toThrow('Tools must be json');
	});
});
