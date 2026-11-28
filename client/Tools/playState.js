import { nameProblem } from './names';

// The table's shared state: who's playing, the teams, and every game's scores. The server keeps it, open to anyone on
// the LAN, and every change is an op applied by this one function, on the server and optimistically in each browser.

export const MAX_NAMES = 20;
export const MAX_ROUNDS = 200;
export const MAX_SCORE = 1_000_000_000;
const MAX_OPS = 100;

export const emptyPlay = () => ({ version: 0, players: [], teams: [], scores: {} });

const fail = message => {
	throw new Error(message);
};

const checkName = name => {
	const problem = nameProblem(name);

	if (problem) fail(problem);

	return name.trim();
};

const nameList = value => {
	if (!Array.isArray(value)) fail('Expected a list of names');
	if (value.length > MAX_NAMES) fail(`${MAX_NAMES} names at most`);

	const names = value.map(checkName);

	if (new Set(names).size !== names.length) fail('Each name is used once');

	return names;
};

const checkKey = (value, what) => {
	if (typeof value !== 'string' || !/^[\w.-]{1,64}$/.test(value)) fail(`Expected ${what}`);

	return value;
};

const checkScore = value => {
	if (value === null) return null;
	if (!Number.isFinite(value) || Math.abs(value) > MAX_SCORE) fail('A score is a number');

	return value;
};

const cleanRounds = rounds => {
	if (!Array.isArray(rounds) || rounds.length > MAX_ROUNDS) fail(`Rounds are a list of ${MAX_ROUNDS} at most`);

	return rounds.map(round => cleanCells(round ?? {}));
};

const cleanCells = cells => {
	if (!cells || typeof cells !== 'object' || Array.isArray(cells)) fail('Expected scores by name');

	return Object.fromEntries(
		Object.entries(cells)
			.map(([name, value]) => [checkName(name), checkScore(value)])
			.filter(([, value]) => value !== null),
	);
};

const cleanSettings = settings => {
	if (settings === undefined) return undefined;
	if (!settings || typeof settings !== 'object') fail('Expected settings');

	const clean = { spec: typeof settings.spec === 'string' ? settings.spec.slice(0, 64) : '' };

	if (typeof settings.lowWins === 'boolean') clean.lowWins = settings.lowWins;
	if (settings.target === null || Number.isFinite(settings.target)) clean.target = settings.target;
	if (settings.by === 'players' || settings.by === 'teams') clean.by = settings.by;

	return clean;
};

/**
 * One tool's scores, checked: rounds of free scoring, a sheet by row, and the table's settings for it
 * @param value the scores as sent
 * @returns {object} the scores
 */
export const cleanToolScores = value => {
	if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Expected scores for a tool');

	const clean = {};

	if (value.rounds !== undefined) clean.rounds = cleanRounds(value.rounds);
	if (value.sheet !== undefined) {
		if (!value.sheet || typeof value.sheet !== 'object' || Array.isArray(value.sheet)) fail('Expected a sheet');
		clean.sheet = Object.fromEntries(
			Object.entries(value.sheet).map(([row, cells]) => [checkName(row), cleanCells(cells)]),
		);
	}

	const settings = cleanSettings(value.settings);

	if (settings) clean.settings = settings;

	return clean;
};

const renameIn = (cells, from, to) => {
	if (!cells || !Object.hasOwn(cells, from)) return cells;

	const { [from]: value, ...rest } = cells;

	return { ...rest, [to]: value };
};

const ops = {
	players: (state, { value }) => ({ ...state, players: nameList(value) }),
	teams: (state, { value }) => ({ ...state, teams: nameList(value) }),
	// Replaces one tool's scores whole: a cleared game, an undone clear, a round added or taken out
	tool: (state, { scope, tool, value }) => {
		checkKey(scope, 'a scope');
		checkKey(tool, 'a tool');

		const scores = { ...state.scores, [scope]: { ...state.scores[scope] } };

		if (value === null) delete scores[scope][tool];
		else scores[scope][tool] = cleanToolScores(value);

		return { ...state, scores };
	},
	// One cell, so two phones scoring the same game at once don't overwrite each other's cells
	cell: (state, { scope, tool, round, row, name, value }) => {
		checkKey(scope, 'a scope');
		checkKey(tool, 'a tool');

		const key = checkName(name);
		const score = checkScore(value);
		const current = state.scores[scope]?.[tool] ?? {};
		const next = { ...current };

		if (row !== undefined) {
			const label = checkName(row);
			const cells = { ...next.sheet?.[label] };

			if (score === null) delete cells[key];
			else cells[key] = score;
			next.sheet = { ...next.sheet, [label]: cells };
		} else {
			if (!Number.isInteger(round) || round < 0 || round >= MAX_ROUNDS) fail('Expected a round');

			const rounds = [...(next.rounds ?? [])];

			while (rounds.length <= round) rounds.push({});

			const cells = { ...rounds[round] };

			if (score === null) delete cells[key];
			else cells[key] = score;
			rounds[round] = cells;
			next.rounds = rounds;
		}

		return ops.tool(state, { scope, tool, value: next });
	},
	// A typo fixed in round four keeps the column's scores, in every game
	rename: (state, { list, from, to }) => {
		if (list !== 'players' && list !== 'teams') fail('Expected players or teams');

		const source = checkName(from);
		const target = checkName(to);

		if (!state[list].includes(source)) fail(`"${source}" isn't playing`);
		if (source !== target && state[list].includes(target)) fail(`"${target}" is already playing`);

		const scores = Object.fromEntries(
			Object.entries(state.scores).map(([scope, tools]) => [
				scope,
				Object.fromEntries(
					Object.entries(tools).map(([tool, data]) => [
						tool,
						{
							...data,
							...(data.rounds && { rounds: data.rounds.map(round => renameIn(round, source, target)) }),
							...(data.sheet && {
								sheet: Object.fromEntries(
									Object.entries(data.sheet).map(([row, cells]) => [row, renameIn(cells, source, target)]),
								),
							}),
						},
					]),
				),
			]),
		);

		return { ...state, [list]: state[list].map(name => (name === source ? target : name)), scores };
	},
	// A new night: nobody playing, nothing scored
	reset: state => ({ ...emptyPlay(), version: state.version }),
};

/**
 * The state after a list of changes, or an error naming what's wrong with one; the state given is left as it was
 * @param state the current state
 * @param changes the ops, each `{ op, ...arguments }`
 * @returns {object} the new state, its version unchanged
 */
export const applyPlayOps = (state, changes) => {
	if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX_OPS) fail('Expected a list of changes');

	return changes.reduce((current, change) => {
		if (!change || !Object.hasOwn(ops, change.op)) fail('Unknown change');

		return ops[change.op](current, change);
	}, state);
};

/**
 * The scores one tool has, rounds and sheet never missing
 * @param state the play state
 * @param scope whose tools
 * @param tool the tool's key
 * @returns {{ rounds: Array, sheet: object, settings?: object }} its scores
 */
export const toolScores = (state, scope, tool) => {
	const data =
		(Object.hasOwn(state.scores, scope) && Object.hasOwn(state.scores[scope], tool) && state.scores[scope][tool]) || {};

	return { rounds: data.rounds?.length ? data.rounds : [{}], sheet: data.sheet ?? {}, settings: data.settings };
};
