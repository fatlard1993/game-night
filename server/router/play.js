import { ValidationError, requestMatch } from '@vanilla-bean/components/app';

import { applyPlayOps, emptyPlay } from '../../client/Tools/playState';
import database from '../database/database';

import { jsonObject } from './jsonObject';

// The file is the server's own, but a hand edit can still leave it in a shape the ops can't work on
const current = () => {
	const state = database.playDb.data;

	return Array.isArray(state?.players) &&
		Array.isArray(state?.teams) &&
		state?.scores &&
		typeof state.scores === 'object'
		? state
		: { ...emptyPlay(), version: Number(state?.version) || 0 };
};

// Generous for a table's worth of games, small enough that one request can't fill the disk
const MAX_STATE_BYTES = 512_000;

const playRouter = async request => {
	let match;

	match = requestMatch('GET', '/api/play', request);
	if (match) return Response.json(current());

	match = requestMatch('PATCH', '/api/play', request);
	if (match) {
		const { ops } = await jsonObject(request);
		let next;

		try {
			next = applyPlayOps(current(), ops);
		} catch (error) {
			throw new ValidationError(error.message);
		}

		next = { ...next, version: current().version + 1 };

		if (JSON.stringify(next).length > MAX_STATE_BYTES)
			throw new ValidationError("That's more than a night's scores can hold");

		database.playDb.data = next;
		await database.playDb.write();

		return Response.json(next);
	}
};

export default playRouter;
