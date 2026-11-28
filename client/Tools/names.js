// What a name may be: a player's, a team's, a scorecard row's. Each becomes a key of a plain object.

export const MAX_NAME_LENGTH = 40;

// These would reach the prototype instead of an entry
export const RESERVED_NAMES = Object.freeze(['__proto__', 'constructor', 'prototype']);

/**
 * What's wrong with a player, team or row name, or nothing
 * @param name the name
 * @returns {string|undefined} the problem, in words
 */
export const nameProblem = name => {
	if (typeof name !== 'string' || !name.trim()) return 'A name needs a letter or two';
	if (name.length > MAX_NAME_LENGTH) return `Names are ${MAX_NAME_LENGTH} characters at most`;
	if (RESERVED_NAMES.includes(name.trim())) return `"${name}" can't be a name here`;
	// eslint-disable-next-line no-control-regex -- control characters are what's being refused
	if (/[\u0000-\u001F]/.test(name)) return 'Names are one line';
};
