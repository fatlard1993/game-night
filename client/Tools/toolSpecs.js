import { MAX_NAME_LENGTH, RESERVED_NAMES } from './names';

// What a game's tools are, as data: the game stores a list of specs, each `{ tool, ...settings }`. The same normalizer
// guards the field in the store and in the game form, so a spec the form accepts is one the server keeps.

export const TOOL_TYPES = Object.freeze(['scorecard', 'dice', 'timer', 'notepad', 'picker']);

export const TOOL_LABELS = Object.freeze({
	scorecard: 'Score',
	dice: 'Dice',
	timer: 'Timer',
	notepad: 'Notes',
	picker: 'Pick',
});

export const TOOL_ICONS = Object.freeze({
	scorecard: 'table-list',
	dice: 'dice',
	timer: 'hourglass-half',
	notepad: 'note-sticky',
	picker: 'shuffle',
});

const UPPER = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes'];

// Named sheets a scorecard points at with `preset`; stored by name, resolved when drawn
export const PRESETS = Object.freeze({
	yahtzee: {
		rows: [
			...UPPER.map(label => ({ label })),
			{ label: 'Upper total', sum: UPPER },
			{ label: 'Upper bonus', bonus: 35, when: 'Upper total', atLeast: 63 },
			{ label: 'Three of a kind' },
			{ label: 'Four of a kind' },
			{ label: 'Full house', choices: [0, 25] },
			{ label: 'Small straight', choices: [0, 30] },
			{ label: 'Large straight', choices: [0, 40] },
			{ label: 'Yahtzee', choices: [0, 50] },
			{ label: 'Chance' },
			{ label: 'Yahtzee bonus', step: 100 },
		],
	},
});

const fail = message => {
	throw new Error(message);
};

const isPlainObject = value => !!value && typeof value === 'object' && !Array.isArray(value);

// Enough for any real game's sheet, few enough that one spec can't bog down every reader's browser
const MAX_TOOLS = 10;
const MAX_ROWS = 60;
const MAX_LIST = 20;

const SETTINGS = Object.freeze({
	scorecard: ['tool', 'label', 'preset', 'rows', 'lowWins', 'target', 'teams'],
	dice: ['tool', 'label', 'count', 'sides', 'faces', 'hold'],
	timer: ['tool', 'label', 'seconds'],
	notepad: ['tool', 'label'],
	picker: ['tool', 'label'],
});

const ROW_SETTINGS = ['label', 'sum', 'bonus', 'when', 'atLeast', 'choices', 'step'];

const knownKeys = (object, allowed, where) => {
	const unknown = Object.keys(object).find(key => !allowed.includes(key));

	if (unknown !== undefined)
		fail(`${where}: "${unknown}" isn't a setting (there are ${allowed.filter(key => key !== 'tool').join(', ')})`);
};

// Rows' scores are kept by label, so a label follows the same rules as a player's name
const checkLabel = (value, where) => {
	if (typeof value !== 'string' || !value.trim()) fail(`${where}: needs a label`);
	if (value.length > MAX_NAME_LENGTH) fail(`${where}: labels are ${MAX_NAME_LENGTH} characters at most`);
	if (RESERVED_NAMES.includes(value.trim())) fail(`${where}: "${value}" can't be a label`);
	// eslint-disable-next-line no-control-regex -- control characters are what's being refused
	if (/[\u0000-\u001F]/.test(value)) fail(`${where}: labels are one line`);

	return value.trim();
};

const optionalLabel = (spec, where) => {
	if (spec.label === undefined || spec.label === '') return {};
	return { label: checkLabel(spec.label, where) };
};

const integer = (value, { where, name, min, max, fallback }) => {
	if (value === undefined || value === '') return fallback;
	if (!Number.isInteger(value) || value < min || value > max)
		fail(`${where}: ${name} must be a whole number from ${min} to ${max}`);

	return value;
};

const flag = (value, where, name) => {
	if (value === undefined) return false;
	if (typeof value !== 'boolean') fail(`${where}: ${name} must be true or false`);

	return value;
};

const numberList = (value, where, name) => {
	if (!Array.isArray(value) || value.length === 0 || value.length > MAX_LIST || !value.every(Number.isFinite)) {
		fail(`${where}: ${name} must be a list of numbers`);
	}

	return value;
};

const normalizeRows = (rows, where) => {
	if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ROWS) {
		fail(`${where}: rows must be a list of 1 to ${MAX_ROWS} rows`);
	}

	const seen = new Set();

	return rows.map((row, index) => {
		const at = `${where}, row ${index + 1}`;

		if (!isPlainObject(row)) fail(`${at}: expected { "label": ... }`);
		knownKeys(row, ROW_SETTINGS, at);

		const label = checkLabel(row.label, at);

		if (seen.has(label)) fail(`${at}: "${label}" is already a row; labels name rows, so each is used once`);

		const earlier = name => {
			if (typeof name !== 'string' || !seen.has(name.trim())) fail(`${at}: "${name}" isn't a row above this one`);

			return name.trim();
		};

		let normalized;

		if (row.sum !== undefined) {
			if (!Array.isArray(row.sum) || row.sum.length === 0 || row.sum.length > MAX_ROWS) {
				fail(`${at}: sum must list the rows it adds`);
			}
			normalized = { label, sum: row.sum.map(earlier) };
		} else if (row.bonus !== undefined) {
			if (!Number.isFinite(row.bonus)) fail(`${at}: bonus must be a number`);
			if (typeof row.when !== 'string') fail(`${at}: a bonus needs "when", the row it watches`);
			if (!Number.isFinite(row.atLeast)) fail(`${at}: a bonus needs "atLeast", the score that earns it`);
			normalized = { label, bonus: row.bonus, when: earlier(row.when), atLeast: row.atLeast };
		} else {
			normalized = { label };
			if (row.choices !== undefined) normalized.choices = numberList(row.choices, at, 'choices');
			if (row.step !== undefined) {
				if (!Number.isFinite(row.step) || row.step <= 0) fail(`${at}: step must be a positive number`);
				normalized.step = row.step;
			}
		}

		seen.add(label);

		return normalized;
	});
};

const normalizers = {
	scorecard: (spec, where) => {
		const normalized = { tool: 'scorecard', ...optionalLabel(spec, where) };

		if (spec.preset !== undefined && spec.rows !== undefined)
			fail(`${where}: a preset brings its own rows; give one or the other`);

		if (spec.preset !== undefined) {
			if (typeof spec.preset !== 'string' || !Object.hasOwn(PRESETS, spec.preset)) {
				fail(`${where}: no preset named "${spec.preset}" (there are ${Object.keys(PRESETS).join(', ')})`);
			}
			normalized.preset = spec.preset;
		} else if (spec.rows !== undefined) {
			normalized.rows = normalizeRows(spec.rows, where);
		}

		if (flag(spec.lowWins, where, 'lowWins')) normalized.lowWins = true;
		if (flag(spec.teams, where, 'teams')) normalized.teams = true;
		if (spec.target !== undefined) {
			if (!Number.isFinite(spec.target)) fail(`${where}: target must be a number`);
			normalized.target = spec.target;
		}

		return normalized;
	},
	dice: (spec, where) => {
		const normalized = {
			tool: 'dice',
			...optionalLabel(spec, where),
			count: integer(spec.count, { where, name: 'count', min: 1, max: 12, fallback: 5 }),
		};

		if (spec.faces !== undefined) {
			if (
				!Array.isArray(spec.faces) ||
				spec.faces.length < 2 ||
				spec.faces.length > MAX_LIST ||
				!spec.faces.every(face => (typeof face === 'string' && face.length <= 8) || Number.isFinite(face))
			) {
				fail(`${where}: faces must list 2 to ${MAX_LIST} faces, each a few characters`);
			}
			normalized.faces = spec.faces.map(String);
		} else {
			normalized.sides = integer(spec.sides, { where, name: 'sides', min: 2, max: 100, fallback: 6 });
		}

		if (flag(spec.hold, where, 'hold')) normalized.hold = true;

		return normalized;
	},
	timer: (spec, where) => ({
		tool: 'timer',
		...optionalLabel(spec, where),
		seconds: integer(spec.seconds, { where, name: 'seconds', min: 1, max: 86_400, fallback: 60 }),
	}),
	notepad: (spec, where) => ({ tool: 'notepad', ...optionalLabel(spec, where) }),
	picker: (spec, where) => ({ tool: 'picker', ...optionalLabel(spec, where) }),
};

/**
 * A game's tools as stored. Nothing (null or undefined) means "chosen from the game's tags"; a list, even an empty
 * one, is the game's own choice. A wrong or unknown setting throws, naming which tool and why.
 * @param value the tools as sent
 * @returns {Array<object>|null} the normalized list, or null for the tag-chosen default
 */
export const normalizeTools = value => {
	if (value === null || value === undefined) return null;
	if (!Array.isArray(value)) fail('Tools must be a list, like [{ "tool": "dice" }]');
	if (value.length > MAX_TOOLS) fail(`${MAX_TOOLS} tools at most`);

	return value.map((spec, index) => {
		const where = `Tool ${index + 1}`;

		if (!isPlainObject(spec)) fail(`${where}: expected { "tool": ... }`);
		if (!TOOL_TYPES.includes(spec.tool)) fail(`${where}: "tool" must be one of ${TOOL_TYPES.join(', ')}`);

		knownKeys(spec, SETTINGS[spec.tool], `${where} (${spec.tool})`);

		return normalizers[spec.tool](spec, `${where} (${spec.tool})`);
	});
};

// What a game gets when it hasn't chosen: tools for what its tags say it's played or scored with. A bare card-game or
// party says neither, and gets none.
const TAG_TOOLS = [
	{ tags: ['dice-game'], tool: { tool: 'dice' } },
	{ tags: ['dice-game', 'trick-taking', 'melding', 'bidding'], tool: { tool: 'scorecard' } },
	{ tags: ['code-breaking'], tool: { tool: 'notepad' } },
];

const ORDER = Object.fromEntries(TOOL_TYPES.map((type, index) => [type, index]));

/**
 * The tools a game's page shows: its own list when it has one, otherwise those its tags suggest. Presets are resolved,
 * so what comes back is ready to draw.
 * @param game the game
 * @returns {Array<object>} the tools, normalized
 */
export const toolsForGame = game => {
	let tools;

	try {
		tools = normalizeTools(game?.tools);
	} catch {
		// A list the server took is valid; one hand-edited into the json and broken falls back like an unset one
		tools = null;
	}

	if (!tools) {
		const tags = new Set(game?.tags || []);

		tools = normalizeTools(
			TAG_TOOLS.filter(entry => entry.tags.some(tag => tags.has(tag)))
				.map(entry => entry.tool)
				.sort((a, b) => ORDER[a.tool] - ORDER[b.tool]),
		);
	}

	return tools.map(spec => (spec.preset ? { ...spec, rows: PRESETS[spec.preset].rows } : spec));
};

/**
 * @param tools the stored tools
 * @returns {string} the Tools field's text: blank for null, else json
 */
export const serializeTools = tools => (Array.isArray(tools) ? JSON.stringify(tools, null, '\t') : '');

/**
 * The Tools field's text, read back: blank is null, anything else a json list of tools
 * @param text the text typed
 * @returns {Array<object>|null} the normalized tools
 */
export const parseTools = text => {
	if (!text?.trim()) return null;

	let value;

	try {
		value = JSON.parse(text);
	} catch {
		fail('Tools must be json, like [{ "tool": "dice", "count": 5 }]');
	}

	return normalizeTools(value);
};
