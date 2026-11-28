import { Notify, Oxject, failureReason, readStorage, writeStorage } from '@vanilla-bean/components';

import { getPlay, patchPlay } from '../api';

import { applyPlayOps, emptyPlay } from './playState';

const CACHE_KEY = 'gameNight.play';
const POLL_MS = 2000;

const usable = state =>
	Array.isArray(state?.players) && Array.isArray(state?.teams) && state.scores && typeof state.scores === 'object';

/**
 * The table's players, teams and scores, as this browser last saw them. Every phone at the table keeps the server's
 * copy in step: a change shows here at once and is sent on, and the server's copy is fetched every couple of seconds
 * while a scorecard or picker is on screen. The last copy is kept in the browser too, so a reload with the server
 * out of reach still shows the scores.
 */
export const play = new Oxject({ state: usable(readStorage(CACHE_KEY)) ? readStorage(CACHE_KEY) : emptyPlay() });

play.subscribe({ key: 'state', callback: state => writeStorage(CACHE_KEY, state) });

let queue = [];
let sending = false;
let unreachable = false;
let users = 0;
let pollInterval;

const adopt = state => {
	if (usable(state) && state.version !== play.state.version) play.state = state;
};

const reportUnreachable = result => {
	if (unreachable) return;

	unreachable = true;
	// It keeps retrying and the scores stay here meanwhile, so the warning needn't wait for a tap
	new Notify({
		intent: 'warning',
		content: `Scores aren't reaching the server (${failureReason(result)}); they're kept here and sent when it's back`,
		anchor: false,
		timeout: 8000,
	});
};

const flush = async () => {
	if (sending || queue.length === 0) return;

	sending = true;

	const ops = queue;

	queue = [];

	const result = await patchPlay(ops);

	sending = false;

	if (result.status === 'error') {
		const status = result.response?.status;

		if (status >= 400 && status < 500) {
			// Refused: what this browser showed never happened, so the server's copy takes over
			new Notify({ intent: 'warning', content: `Not kept: ${failureReason(result)}`, anchor: false });
			refresh();
		} else {
			queue = [...ops, ...queue];
			reportUnreachable(result);
		}

		return;
	}

	unreachable = false;

	// Changes made while this one was out would be undone by its answer; they bring their own
	if (queue.length === 0) adopt(result.body);
	else flush();
};

const refresh = async () => {
	if (queue.length > 0 || sending) {
		flush();

		return;
	}

	const result = await getPlay();

	if (result.status === 'error') return;

	unreachable = false;

	if (queue.length === 0 && !sending) adopt(result.body);
};

/**
 * Change the table's state. It shows here at once; a change the rules refuse throws, naming why, and changes nothing.
 * @param {Array<object>} ops the changes (see playState)
 */
export const changePlay = ops => {
	play.state = applyPlayOps(play.state, ops);
	queue.push(...ops);
	flush();
};

const poll = () => {
	if (document.visibilityState === 'visible') refresh();
};

/**
 * Keeps this browser's copy in step for as long as the component is on screen
 * @param component a component that shows the table's state
 */
export const followPlay = component => {
	users++;

	if (users === 1) {
		refresh();
		pollInterval = setInterval(poll, POLL_MS);
		document.addEventListener('visibilitychange', poll);
	}

	component.addCleanup('followPlay', () => {
		users--;

		if (users === 0) {
			clearInterval(pollInterval);
			document.removeEventListener('visibilitychange', poll);
		}
	});
};
