import { Oxject, readStorage, writeStorage } from '@vanilla-bean/components';
import { openTable } from '@vanilla-bean/web-game-framework/client';

import { applyPlayOps, emptyPlay } from './playState';

const CACHE_KEY = 'gameNight.play';
// How long to wait before asking for the table again when the server couldn't be reached
const RETRY_MS = 5000;

const usable = state =>
	Array.isArray(state?.players) && Array.isArray(state?.teams) && state.scores && typeof state.scores === 'object';

/**
 * The table's players, teams and scores, as this browser sees them. The server keeps them on its open table (the game
 * framework's), and every phone at the table is sent each change as it's made. A change shows here at once and is sent
 * on; one the rules refuse is taken back, and one made with the server out of reach is kept in this browser and sent
 * when it's back. The last copy is kept in the browser too, so a reload with the server out of reach still shows the
 * scores.
 */
export const play = new Oxject({ state: usable(readStorage(CACHE_KEY)) ? readStorage(CACHE_KEY) : emptyPlay() });

play.subscribe({ key: 'state', callback: state => writeStorage(CACHE_KEY, state) });

let table = null;
let opening = null;
// Changes made before the table could be reached at all, sent once it is
const waiting = [];

const open = () =>
	(opening ??= openTable({
		apply: applyPlayOps,
		onState: state => {
			if (usable(state)) play.state = state;
		},
	}).then(opened => {
		if (!opened) {
			opening = null;
			setTimeout(open, RETRY_MS);

			return null;
		}

		table = opened;
		for (const ops of waiting.splice(0)) table.change(ops);

		return table;
	}));

/**
 * Change the table's state. It shows here at once; a change the rules refuse throws, naming why, and changes nothing.
 * @param {Array<object>} ops the changes (see playState)
 */
export const changePlay = ops => {
	play.state = applyPlayOps(play.state, ops);

	if (table) table.change(ops);
	else {
		waiting.push(ops);
		open();
	}
};

/**
 * Keeps this browser's copy in step: the table is opened the first time a component that shows it is on screen, and
 * stays open for the page, since every change to it is pushed rather than asked for
 */
export const followPlay = () => open();
