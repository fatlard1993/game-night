import { readStorage, writeStorage } from '@vanilla-bean/components';

// Dice, timers, notes and the open tab are this device's; players and scores are the table's (see play.js)
const PREFIX = 'gameNight.tools';

/**
 * Each tool's key in its list: its kind, numbered from the second of a kind on. Keyed by kind rather than place, a
 * timer added ahead of a scorecard leaves the scorecard's scores where they were.
 * @param tools the tools
 * @returns {string[]} their keys, in order
 */
export const toolKeys = tools => {
	const seen = {};

	return tools.map(({ tool }) => {
		seen[tool] = (seen[tool] ?? 0) + 1;

		return seen[tool] === 1 ? tool : `${tool}.${seen[tool]}`;
	});
};

/**
 * A value kept on this device for one game's tools (or the tools page's, as 'general')
 * @param scope whose tools
 * @param key what's kept: a tool's key, or a setting of the panel's
 * @returns {{ key: string, read: Function, write: Function }} read(fallback), and write(value) with undefined removing it
 */
export const toolStorage = (scope, key) => {
	const storageKey = `${PREFIX}.${scope}.${key}`;

	return {
		key: storageKey,
		read: (fallback = null) => readStorage(storageKey, fallback),
		write: value => writeStorage(storageKey, value),
	};
};

/**
 * A device setting made against a tool's spec, kept only while the spec is the one it was made against: once the game
 * changes its dice or its timer, the device takes the game's new numbers instead of holding on to its own.
 * @param saved what the device kept, with the `spec` it was made against
 * @param spec the tool's spec now
 * @returns {object} the saved settings, or {} when the spec has changed
 */
export const settingsFor = (saved, spec) => (saved && saved.spec === specSignature(spec) ? saved : {});

/**
 * A short fingerprint of a spec, kept beside settings made against it
 * @param spec the tool's spec
 * @returns {string} the fingerprint
 */
export const specSignature = spec => {
	const text = JSON.stringify(spec);
	let hash = 5381;

	for (let index = 0; index < text.length; index++) hash = (hash * 33) ^ text.charCodeAt(index);

	return (hash >>> 0).toString(36);
};
