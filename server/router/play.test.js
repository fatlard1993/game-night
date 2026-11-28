import fs from 'fs';
import os from 'os';
import path from 'path';

import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { emptyPlay } from '../../client/Tools/playState';
import { initAuth } from '../auth';
import database from '../database/database';

import router from './router';

const dbPath = path.join(os.tmpdir(), `gameNight-play-test-${process.pid}.json`);

await database.init({ path: dbPath });
await initAuth({ password: 'correct horse' });

afterAll(() => {
	fs.rmSync(dbPath, { force: true });
	fs.rmSync(database.playDb.path, { force: true });
	fs.rmSync(path.join(os.tmpdir(), `gameNight-play-test-${process.pid}-files`), { recursive: true, force: true });
});

beforeEach(() => {
	database.playDb.data = emptyPlay();
});

const patch = ops =>
	router(
		new Request('http://test/api/play', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ops }),
		}),
	);

describe('/api/play', () => {
	test('anyone on the LAN can score: no admin session needed, and the version moves on', async () => {
		const response = await patch([
			{ op: 'players', value: ['Ana', 'Ben'] },
			{ op: 'cell', scope: 'g1', tool: 'scorecard', round: 0, name: 'Ana', value: 7 },
		]);

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ version: 1, players: ['Ana', 'Ben'] });

		const saved = await (await router(new Request('http://test/api/play'))).json();

		expect(saved.scores.g1.scorecard.rounds).toEqual([{ Ana: 7 }]);
	});

	test('a change that is wrong is refused whole, saying why, and nothing is kept', async () => {
		const response = await patch([
			{ op: 'players', value: ['Ana'] },
			{ op: 'players', value: ['__proto__'] },
		]);

		expect(response.status).toBe(400);
		expect((await response.json()).error).toContain("can't be a name");
		expect(database.playDb.data.players).toEqual([]);
	});

	test('the rest of the api still needs an admin', async () => {
		const response = await router(
			new Request('http://test/api/games', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{}',
			}),
		);

		expect(response.status).toBe(401);
	});
});
