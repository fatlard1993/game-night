import { ActionRefused, createTable, refuse } from '@vanilla-bean/web-game-framework';

import { applyPlayOps, emptyPlay } from '../client/Tools/playState';

// Generous for a table's worth of games, small enough that one change can't fill the disk
const MAX_TABLE_BYTES = 512_000;

/**
 * Tonight's players, teams and scores: the game framework's open table, which anyone at the table changes and every
 * phone is sent as it changes. A change is a list of ops, applied by the same function the page applies them with; one
 * the rules turn down is refused with why, and nothing of it is kept.
 * @param {Function} initial - () => a new table's state: the scores kept before the table moved here
 * @returns {Function} The table's Game class
 */
export const tableOf = (initial = emptyPlay) =>
	createTable({
		apply: (state, ops) => {
			let next;

			try {
				next = applyPlayOps(state, ops);
			} catch (error) {
				if (error instanceof ActionRefused) throw error;
				refuse(error.message);
			}
			if (JSON.stringify(next).length > MAX_TABLE_BYTES) refuse("That's more than a night's scores can hold");

			return next;
		},
		initial,
	});
