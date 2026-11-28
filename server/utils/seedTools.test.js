import fs from 'fs';
import os from 'os';
import path from 'path';

import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { normalizeTools } from '../../client/Tools/toolSpecs';
import database from '../database/database';
import games from '../database/games';

import { seed } from './seedGames';
import { backfillSeedTools, seedTools } from './seedTools';

const dbPath = path.join(os.tmpdir(), `gameNight-seedTools-test-${process.pid}.json`);

await database.init({ path: dbPath });

afterAll(() => {
	fs.rmSync(dbPath, { force: true });
	fs.rmSync(database.playDb.path, { force: true });
	fs.rmSync(path.join(os.tmpdir(), `gameNight-seedTools-test-${process.pid}-files`), { recursive: true, force: true });
});

beforeEach(() => {
	database.data.games = {};
});

describe('seedTools', () => {
	test('every entry names a seeded game and is a list the store accepts', () => {
		const names = new Set(seed.map(game => game.name));

		for (const [name, tools] of Object.entries(seedTools)) {
			expect(names).toContain(name);
			expect(() => normalizeTools(tools), name).not.toThrow();
		}
	});

	test('a seeded game from before tools gets its own; one whose tools were ever set keeps them', async () => {
		const old = await games.create({ name: 'Yahtzee' });
		const byTags = await games.create({ name: 'Hearts', tools: null });
		const homemade = await games.create({ name: 'Farkle', tools: [] });

		// Stored before the field existed: no tools key at all
		delete database.data.games[old.id].tools;

		expect(await backfillSeedTools()).toBe(1);
		expect(games.data[old.id].tools).toEqual(normalizeTools(seedTools.Yahtzee));
		expect(games.data[byTags.id].tools).toBeNull();
		expect(games.data[homemade.id].tools).toEqual([]);
		expect(await backfillSeedTools()).toBe(0);
	});
});
