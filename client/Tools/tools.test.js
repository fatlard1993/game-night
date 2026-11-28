import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';

import * as api from '../api';

// The server is out of the picture: changes are answered with the state they make, so a test sees what a phone would
let server;
const patchPlay = mock(async ops => {
	const { applyPlayOps } = await import('./playState');

	server = { ...applyPlayOps(server, ops), version: server.version + 1 };

	return { status: 'success', response: { ok: true, status: 200 }, body: server };
});
const getPlay = mock(async () => ({ status: 'success', response: { ok: true, status: 200 }, body: server }));

mock.module('../api', () => ({ ...api, getPlay, patchPlay }));

const { emptyPlay } = await import('./playState');
const { changePlay, play } = await import('./play');
const { default: Dice } = await import('./Dice');
const { default: Notepad } = await import('./Notepad');
const { default: Picker } = await import('./Picker');
const { default: Scorecard, describeStandings } = await import('./Scorecard');
const { default: Timer } = await import('./Timer');
const { default: ToolPanel } = await import('./ToolPanel');
const { armAlarm } = await import('./alarm');
const { PRESETS, normalizeTools } = await import('./toolSpecs');
const { toolKeys, toolStorage } = await import('./toolState');

const type = (input, value) => {
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
};

const settled = () => new Promise(resolve => setTimeout(resolve, 20));

const totals = tool => [...tool.elem.querySelectorAll('tfoot td')].slice(1).map(cell => cell.textContent);

const button = (root, label) => [...root.querySelectorAll('button')].find(elem => elem.textContent.trim() === label);

let tool;

beforeEach(() => {
	localStorage.clear();
	server = { ...emptyPlay(), players: ['Ana', 'Ben'] };
	play.state = { ...server };
});

afterEach(() => {
	tool?.destroy();
	for (const elem of document.querySelectorAll('dialog')) elem.remove();
});

describe('Scorecard', () => {
	const make = (spec = { tool: 'scorecard' }) =>
		(tool = new Scorecard({ appendTo: document.body, spec, scope: 'test', toolKey: 'scorecard' }));

	const cell = label => tool.elem.querySelector(`input[aria-label="${label}"]`);
	const status = () => tool.elem.querySelector('[role="status"]').textContent;

	test('rounds add down each column as they are typed, in the cell being typed in', () => {
		make();

		const ana = cell('Ana, Round 1');

		type(ana, '7');
		type(cell('Ben, Round 1'), '3');

		expect(totals(tool)).toEqual(['7', '3']);
		expect(cell('Ana, Round 1')).toBe(ana);
		expect(status()).toBe('Ana leads with 7');
	});

	test('what is typed reaches the server, so every phone at the table has it', async () => {
		make();
		type(cell('Ben, Round 1'), '12');

		await settled();

		expect(server.scores.test.scorecard.rounds).toEqual([{ Ben: 12 }]);
	});

	test("another phone's scores show up, and the cell being typed in keeps what's typed", () => {
		make();

		const ana = cell('Ana, Round 1');

		ana.focus();
		type(ana, '4');
		play.state = { ...play.state, version: 99, scores: { test: { scorecard: { rounds: [{ Ana: 1, Ben: 9 }] } } } };

		expect(cell('Ben, Round 1').value).toBe('9');
		expect(ana.value).toBe('4');
	});

	test('a player added elsewhere gets a column', () => {
		make();
		changePlay([{ op: 'players', value: ['Ana', 'Ben', 'Cy'] }]);

		expect(totals(tool)).toEqual(['0', '0', '0']);
	});

	test('a sheet fills its subtotals and bonus from the rows above them', () => {
		const [spec] = normalizeTools([{ tool: 'scorecard', rows: PRESETS.yahtzee.rows }]);

		make(spec);

		for (const [label, value] of [
			['Fours', '16'],
			['Fives', '20'],
			['Sixes', '30'],
		]) {
			type(cell(`Ana, ${label}`), value);
		}

		const row = label =>
			[...tool.elem.querySelectorAll('tbody tr')].find(tr => tr.firstElementChild.textContent === label);

		expect(row('Upper total').children[1].textContent).toBe('66');
		expect(row('Upper bonus').children[1].textContent).toBe('35');
		expect(totals(tool)).toEqual(['101', '0']);
	});

	test('a round can be removed, and put back', () => {
		make();
		button(tool.elem, 'Add a round').click();
		type(cell('Ana, Round 2'), '5');
		tool.removeRound(0);

		expect(cell('Ana, Round 1').value).toBe('5');
		expect(cell('Ana, Round 2')).toBeNull();

		button(document.body, 'Undo').click();

		expect(cell('Ana, Round 2').value).toBe('5');
	});

	test('clearing scores can be undone', () => {
		make();
		type(cell('Ana, Round 1'), '8');
		button(tool.elem, 'Clear scores').click();

		expect(totals(tool)).toEqual(['0', '0']);

		button(document.body, 'Undo').click();

		expect(totals(tool)).toEqual(['8', '0']);
	});

	test("a renamed player keeps their column's scores", () => {
		make();
		type(cell('Ben, Round 1'), '6');
		changePlay([{ op: 'rename', list: 'players', from: 'Ben', to: 'Benny' }]);

		expect(cell('Benny, Round 1').value).toBe('6');
	});

	test("a team game scores by the table's teams", () => {
		changePlay([{ op: 'teams', value: ['Us', 'Them'] }]);
		make({ tool: 'scorecard', teams: true });

		expect(cell('Us, Round 1')).not.toBeNull();
		expect(cell('Ana, Round 1')).toBeNull();
	});

	test('the table can make a game low-wins, until the game itself changes', () => {
		make();
		type(cell('Ana, Round 1'), '30');
		type(cell('Ben, Round 1'), '10');
		tool.setRules({ lowWins: true });

		expect(status()).toBe('Ben leads with 10');

		tool.destroy();
		make({ tool: 'scorecard', target: 50 });

		expect(status()).toBe('Ana leads with 30 · 50 ends the game');
	});

	test('a name that is an object key is refused, not stored where every game would see it', () => {
		expect(() => changePlay([{ op: 'players', value: ['__proto__'] }])).toThrow();
		expect(() =>
			changePlay([{ op: 'cell', scope: 'test', tool: 'scorecard', row: '__proto__', name: 'Ana', value: 7 }]),
		).toThrow();
		expect({}.Ana).toBeUndefined();
	});
});

describe('describeStandings', () => {
	test('says when the game is over and who won it', () => {
		expect(describeStandings({ Ana: 104, Ben: 60 }, { lowWins: true, target: 100 }, true)).toBe(
			'Game over: Ben wins with 60',
		);
	});

	test('before anything is written, says how it is won', () => {
		expect(describeStandings({ Ana: 0 }, { target: 500 }, false)).toBe('Highest total wins · 500 ends the game');
	});
});

describe('Dice', () => {
	const make = spec => (tool = new Dice({ appendTo: document.body, spec, storage: toolStorage('test', 'dice') }));

	test('a held die keeps its face through a roll', () => {
		make({ tool: 'dice', count: 3, sides: 6, hold: true });
		tool.roll();

		const kept = tool.state.values[1];

		tool.elem.querySelectorAll('.die')[1].click();

		expect(tool.state.held[1]).toBe(true);

		for (let roll = 0; roll < 20; roll++) {
			tool.roll();
			expect(tool.state.values[1]).toBe(kept);
		}
	});

	test('dice with faces show them', () => {
		make({ tool: 'dice', count: 4, faces: ['A', 'K'] });
		tool.roll();

		for (const die of tool.elem.querySelectorAll('.die')) expect(['A', 'K']).toContain(die.textContent);
	});

	test("the table's count lasts until the game changes its dice", () => {
		make({ tool: 'dice', count: 5, sides: 6 });
		tool.setCount(2);
		tool.destroy();
		make({ tool: 'dice', count: 5, sides: 6 });

		expect(tool.state.count).toBe(2);

		tool.destroy();
		make({ tool: 'dice', count: 3, sides: 6 });

		expect(tool.state.count).toBe(3);
	});

	test('a size the game asked for is listed among the sides', () => {
		make({ tool: 'dice', count: 1, sides: 3 });

		expect([...tool.elem.querySelectorAll('option')].some(option => option.textContent === 'd3')).toBe(true);
	});
});

describe('Timer', () => {
	const make = () =>
		(tool = new Timer({
			appendTo: document.body,
			spec: { tool: 'timer', seconds: 90 },
			storage: toolStorage('test', 'timer'),
			title: 'Charades',
		}));

	test('shows its length, and keeps running through being drawn again', () => {
		make();

		expect(tool.elem.textContent).toContain('1:30');

		tool.toggle();
		tool.destroy();
		make();

		expect(tool.running).toBe(true);
		expect(tool.secondsLeft).toBeGreaterThan(88);
	});

	test('goes off with nothing on screen, naming the game, and the timer shows it done', async () => {
		const storage = toolStorage('test', 'timer');

		make();
		tool.toggle();
		tool.destroy();
		tool = null;
		storage.write({ ...storage.read(), endsAt: Date.now() + 5 });
		armAlarm(storage.key);

		await settled();

		expect(document.body.textContent).toContain("Time's up: Charades");

		make();

		expect(tool.running).toBe(false);
		expect(tool.elem.textContent).toContain('Again');
	});
});

describe('Notepad', () => {
	const storage = toolStorage('test', 'notepad');

	test('cleared notes stay cleared, even typed a moment before, and Undo brings them back', async () => {
		tool = new Notepad({ appendTo: document.body, spec: { tool: 'notepad' }, storage });
		type(tool.elem.querySelector('textarea'), 'Ana owes Ben 5');
		tool.clear();

		await new Promise(resolve => setTimeout(resolve, 350));

		expect(localStorage.getItem(storage.key)).toBeNull();

		button(document.body, 'Undo').click();

		expect(tool.elem.querySelector('textarea').value).toBe('Ana owes Ben 5');
	});
});

describe('Picker', () => {
	test('says what it needs before it can pick', () => {
		play.state = { ...play.state, players: ['Ana'] };
		tool = new Picker({ appendTo: document.body, spec: { tool: 'picker' }, storage: toolStorage('test', 'picker') });

		expect(button(tool.elem, 'Pick a player').disabled).toBe(true);
		expect(tool.elem.textContent).toContain('Name two players to pick between');
	});
});

describe('ToolPanel', () => {
	test('tools are kept by kind, so one added ahead of another leaves its state where it was', () => {
		expect(toolKeys([{ tool: 'timer' }, { tool: 'scorecard' }, { tool: 'timer' }])).toEqual([
			'timer',
			'scorecard',
			'timer.2',
		]);
	});

	test("a lone tool's label is shown above it", () => {
		tool = new ToolPanel({ appendTo: document.body, tools: [{ tool: 'notepad', label: 'Bids' }], scope: 'test' });

		expect(tool.elem.textContent).toContain('Bids');
	});

	test('the tab last open is open again', () => {
		const tools = normalizeTools([{ tool: 'timer' }, { tool: 'notepad' }]);

		tool = new ToolPanel({ appendTo: document.body, tools, scope: 'test' });
		tool.elem.querySelectorAll('[role="tab"]')[1].click();
		tool.destroy();
		tool = new ToolPanel({ appendTo: document.body, tools, scope: 'test' });

		expect(tool.elem.querySelector('[aria-selected="true"]').textContent).toContain('Notes');
	});
});

describe('the server out of reach', () => {
	test('scores stay on the phone, it says so, and they are sent when it is back', async () => {
		patchPlay.mockImplementationOnce(async () => ({ status: 'error', response: { ok: false, status: 503 }, body: {} }));
		tool = new Scorecard({ appendTo: document.body, spec: { tool: 'scorecard' }, scope: 'test' });
		type(tool.elem.querySelector('input[aria-label="Ana, Round 1"]'), '3');

		await settled();

		expect(document.body.textContent).toContain("Scores aren't reaching the server");
		expect(totals(tool)).toEqual(['3', '0']);

		changePlay([{ op: 'cell', scope: 'test', tool: 'scorecard', round: 0, name: 'Ben', value: 2 }]);

		await settled();

		expect(server.scores.test.scorecard.rounds).toEqual([{ Ana: 3, Ben: 2 }]);
	});
});
