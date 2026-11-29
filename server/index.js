#!/usr/bin/env bun

import os from 'os';
import path from 'path';

import { Server } from '@vanilla-bean/web-game-framework';
import Argi from 'argi-cli';

import { emptyPlay } from '../client/Tools/playState';

import { initAuth } from './auth';
import database from './database/database';
import { resumeSteamEnrichment } from './steam';
import router from './router/router';
import { tableOf } from './table';
import { seedGames } from './utils/seedGames';

const { options } = new Argi({
	options: {
		database: {
			type: 'string',
			alias: 'd',
			defaultValue: path.join(os.homedir(), '.gameNight.json'),
			description: 'Database json file to use',
		},
		port: {
			type: 'number',
			alias: 'p',
			defaultValue: 8034,
		},
		password: {
			type: 'string',
			description: 'Admin password for adding and editing games (or set GAME_NIGHT_PASSWORD)',
		},
	},
});

// The password is not printed with the rest; it would land in the log on every dev restart
if (process.env.NODE_ENV === 'development') console.log('Options', { ...options, password: undefined });

await database.init({ path: options.database });

await initAuth({ password: options.password || process.env.GAME_NIGHT_PASSWORD });

await seedGames();

// The table's scores kept before it moved onto the framework's open table carry over
const Table = tableOf(() => structuredClone(database.playDb.data ?? emptyPlay()));
const { dir, name } = path.parse(options.database);

new Server({
	port: options.port,
	router: () => router,
	Game: Table,
	table: true,
	database: path.join(dir, `${name}-table.json`),
	// Fits the 15MB upload cap plus its base64/JSON overhead; anything bigger is rejected before it can balloon memory
	serve: { maxRequestBodySize: 32_000_000 },
});

// A Steam import trickles storefront data for minutes; if the process stopped partway through,
// the rest of that library would have stayed bare forever without this
resumeSteamEnrichment();
