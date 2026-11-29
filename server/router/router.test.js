import fs from 'fs';
import os from 'os';
import path from 'path';

import { afterAll, describe, expect, test } from 'bun:test';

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

describe('the api', () => {
	test('a write needs an admin', async () => {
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
