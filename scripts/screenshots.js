// The docs' pictures, taken in Chrome from a throwaway game-night of classics and made-up games. The client is built,
// and the library kept, in a temporary folder: ~/.gameNight.json is never opened, and a game-night running from this
// checkout keeps the build it is serving. A picture that shows this computer's name, user or address, or a cover
// docs/code.md doesn't credit, fails instead of being saved.
//
//   bun run screenshots             every picture, into img/
//   bun run screenshots game dice   only the ones named
import { mkdtemp, rm } from 'fs/promises';
import os from 'os';
import path from 'path';

import { buildClient } from '@vanilla-bean/components/app';
import { chromium } from 'playwright-core';

import { games, idOf, table } from './screenshotScene';

const ROOT = path.join(import.meta.dir, '..');
const PICTURES = path.join(ROOT, 'img');
const COVERS = path.join(ROOT, 'node_modules/.cache/game-night-covers');
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 };
const COLUMN = { viewport: { width: 1000, height: 760 }, deviceScaleFactor: 1.5 };
const PHONE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const PASSWORD = 'for the pictures only';

const folder = await mkdtemp(path.join(os.tmpdir(), 'game-night-screenshots-'));

let server;
let browser;
let cleaning;

// Once: an interrupt closes the browser, and the shot that breaks gets here too
const cleanUp = () =>
	(cleaning ??= (async () => {
		await browser?.close();
		server?.kill();
		await server?.exited;
		await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
	})());

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => cleanUp().finally(() => process.exit(1)));

const freePort = async () => {
	const probe = Bun.serve({ port: 0, fetch: () => new Response() });
	const { port } = probe;

	await probe.stop(true);

	return port;
};

const credits = decodeURIComponent(await Bun.file(path.join(ROOT, 'docs/code.md')).text());
const isCredited = ({ commonsFile }) => credits.includes(`(https://commons.wikimedia.org/wiki/File:${commonsFile})`);

/**
 * A credited cover, as wide as a picture needs it: from Wikimedia Commons the first time, then from node_modules/.cache
 * @param {string} commonsFile - Its name there
 * @returns {Promise<object>} Its type and content
 */
const coverOf = async commonsFile => {
	const cached = Bun.file(path.join(COVERS, commonsFile));

	if (!(await cached.exists())) {
		const address = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commonsFile)}`;
		// A drawing asked for at a width comes back as a PNG
		const response = await fetch(commonsFile.endsWith('.svg') ? address : `${address}?width=960`, {
			headers: { 'User-Agent': 'game-night-screenshots/1.0' },
		});

		if (!response.ok) throw new Error(`Wikimedia Commons answered ${response.status} for ${commonsFile}`);

		await Bun.write(cached, await response.arrayBuffer());
	}

	// By its name in lower case: Bun knows no type for .JPG
	return { type: Bun.file(commonsFile.toLowerCase()).type, content: await cached.bytes() };
};

/** Writes the library, its files and tonight's table where a game-night given `library.json` looks for them */
const writeLibrary = async () => {
	const records = {};

	for (const { commonsFile, files: own = {}, ...game } of games) {
		const files = { ...own };

		if (commonsFile && isCredited({ commonsFile })) files.cover = { name: 'cover', ...(await coverOf(commonsFile)) };

		for (const [fileId, { content }] of Object.entries(files))
			await Bun.write(path.join(folder, 'library-files', game.id, fileId), content);

		records[game.id] = {
			...game,
			files: Object.fromEntries(
				Object.entries(files).map(([fileId, { name, type, content }]) => [
					fileId,
					{ name, type, size: content.length },
				]),
			),
		};
	}

	await Bun.write(path.join(folder, 'library.json'), JSON.stringify({ games: records }));
	await Bun.write(path.join(folder, 'library-play.json'), JSON.stringify(table));
};

/**
 * Starts game-night on that library.
 * @returns {Promise<string>} Its address
 */
const startServer = async () => {
	const port = await freePort();
	const url = `http://localhost:${port}`;

	server = Bun.spawn(
		[
			process.execPath,
			path.join(ROOT, 'server/index.js'),
			...['--database', path.join(folder, 'library.json'), '--port', String(port)],
		],
		{
			// The server reads its built client from client/build under where it runs
			cwd: folder,
			env: { PATH: process.env.PATH, NODE_ENV: 'production', HOME: folder, GAME_NIGHT_PASSWORD: PASSWORD },
			stdout: 'ignore',
			stderr: 'inherit',
		},
	);

	for (let tries = 0; tries < 100; tries++) {
		if (await fetch(url).catch(() => null)) return url;
		await Bun.sleep(100);
	}

	throw new Error("The server didn't start");
};

try {
	const [{ success }] = await Promise.all([
		buildClient({
			entrypoints: [path.join(ROOT, 'client/index.html')],
			outdir: path.join(folder, 'client/build'),
		}),
		writeLibrary(),
	]);

	if (!success) throw new Error("The client didn't build");

	const url = await startServer();

	browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });

	const addresses = Object.values(os.networkInterfaces())
		.flat()
		.filter(({ internal }) => !internal)
		.map(({ address }) => address);
	const secrets = [...addresses, os.hostname(), os.userInfo().username].map(
		secret => new RegExp(`(?<![\\w.])${secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w.])`, 'i'),
	);
	const seen = new Set();

	const openPage = async (
		address,
		{ device = COLUMN, admin = false, ready = '[role="tab"], [placeholder="Add a player"]' } = {},
	) => {
		const context = await browser.newContext({ ...device, reducedMotion: 'reduce' });

		context.setDefaultTimeout(5000);

		if (admin) {
			const answer = await context.request.post(`${url}/api/session`, { data: { password: PASSWORD } });

			if (!answer.ok()) throw new Error(`The login answered ${answer.status()}`);
		}

		const page = await context.newPage();

		page.on('pageerror', error => console.error(`A page failed: ${error.message}`));
		// The same dice every time
		await page.addInitScript(() => {
			let last = 11;

			Math.random = () => (last = (last * 48_271) % 2_147_483_647) / 2_147_483_647;
		});
		await page.goto(url + address);
		await page.locator(ready).first().waitFor();
		// The table's players and scores arrive after the page does
		if (await page.getByPlaceholder('Add a player').count()) await page.getByText(table.players[0]).first().waitFor();
		await page.evaluate(() => document.fonts.ready);

		return page;
	};

	const openLibrary = (query, options) =>
		openPage(`/games${query}`, { device: DESKTOP, ready: '[data-game-id]', ...options });
	const openGame = (name, options) => openPage(`/games/${idOf(name)}`, options);

	/** The page's picture, once its covers are in, nothing is moving, and nothing in it is private or uncredited */
	const picture = async (page, clip = { x: 0, y: 0, ...page.viewportSize() }) => {
		// A search in the address repaints the library a moment after it opens, dropping the images being loaded
		await page.waitForTimeout(800);

		const { shown, covers } = await page.evaluate(async ({ x, y, width, height }) => {
			const inView = element => {
				const box = element.getBoundingClientRect();

				return box.bottom > y && box.top < y + height && box.right > x && box.left < x + width;
			};
			const images = [...document.images].filter(image => image.checkVisibility() && inView(image));

			await Promise.all(images.map(image => image.decode()));
			await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

			return {
				shown: [
					document.documentElement.outerHTML,
					...[...document.querySelectorAll('input, textarea, select')].map(field => field.value),
				].join('\n'),
				// A card with no cover counts too: where the seed gives that game one, it's missing for want of a credit
				covers: [
					...images.map(image => new URL(image.src).pathname.split('/')[3]),
					...[...document.querySelectorAll('[data-game-id] a.name, a[href^="/games/"]')]
						.filter(link => inView(link.closest('[data-game-id]') ?? link))
						.map(link => link.getAttribute('href').split('/')[2]),
				],
			};
		}, clip);
		const secret = secrets.find(each => each.test(shown));

		if (secret) throw new Error(`The page shows something of this computer's own: ${secret}`);

		const covered = games.filter(({ id, commonsFile }) => commonsFile && covers.includes(id));
		const uncredited = covered.filter(game => !isCredited(game));

		if (uncredited.length)
			throw new Error(`docs/code.md credits no cover for ${uncredited.map(({ name }) => name).join(', ')}`);

		for (const { commonsFile } of covered) seen.add(commonsFile);

		return page.screenshot({ clip });
	};

	/** The page from its top to a little under the first thing `locator` finds */
	const upTo = async (page, locator) => {
		// Covers and fonts still arriving move what's below them
		await page.waitForTimeout(400);

		const { y, height } = await locator.last().boundingBox();

		return picture(page, { x: 0, y: 0, width: page.viewportSize().width, height: Math.ceil(y + height) + 10 });
	};

	const tall = ({ viewport, ...device }, height) => ({ ...device, viewport: { ...viewport, height } });

	const shots = {
		screenshot: async () => {
			const page = await openLibrary('');

			// Two rows of five
			return upTo(page, page.locator('[data-game-id]').nth(9));
		},

		phone: async () => picture(await openLibrary('', { device: PHONE })),

		search: async () => {
			const page = await openLibrary('?players=5&time=30&q=blufing');

			return upTo(page, page.locator('[data-game-id]').last());
		},

		game: async () => {
			const page = await openGame('Farkle', { device: tall(COLUMN, 1400) });

			return upTo(page, page.getByText('triggers the final round'));
		},

		sheet: async () => {
			const page = await openGame('Yahtzee', { device: tall(COLUMN, 1400) });

			return upTo(page, page.getByText('Pick who goes first'));
		},

		rounds: async () => picture(await openGame('Hearts', { device: PHONE })),

		dice: async () => {
			const page = await openGame('Yahtzee');

			await page.getByRole('tab', { name: 'Dice' }).click();
			await page.getByRole('button', { name: 'Roll' }).click();
			for (const die of [3, 5]) await page.getByRole('button', { name: `Die ${die}` }).click();
			await page.mouse.move(0, 0);

			return upTo(page, page.getByRole('button', { name: 'Roll' }));
		},

		timer: async () => {
			const page = await openPage('/tools');

			await page.getByRole('tab', { name: 'Timer' }).click();
			await page.getByRole('button', { name: /^\W*Start$/ }).click();
			await page.mouse.move(0, 0);

			return upTo(page, page.getByRole('button', { name: 'Pause' }));
		},

		details: async () => {
			const page = await openGame('Backyard Bolf', { device: tall(COLUMN, 1400), admin: true });

			await page.getByRole('button', { name: 'Edit details' }).click();
			await page.waitForTimeout(400);

			return picture(page, await page.locator('dialog[open]').boundingBox());
		},

		editor: async () => {
			const page = await openGame('Backyard Bolf', { device: tall(COLUMN, 900), admin: true });

			await page.getByRole('button', { name: /^\W*Edit$/ }).click();

			return picture(page);
		},
	};

	const wanted = process.argv.slice(2);
	const unknown = wanted.filter(name => !shots[name]);

	if (unknown.length)
		throw new Error(`No picture called ${unknown.join(', ')}. The pictures: ${Object.keys(shots).join(', ')}`);

	const taken = await Promise.allSettled(
		(wanted.length ? wanted : Object.keys(shots)).map(async name => {
			await Bun.write(path.join(PICTURES, `${name}.png`), await shots[name]());
			console.log(`img/${name}.png`);
		}),
	);
	const failed = taken.filter(({ status }) => status === 'rejected');

	for (const { reason } of failed) console.error(reason.message);
	if (failed.length) process.exitCode = 1;

	if (!wanted.length && !failed.length) {
		const unseen = games.filter(game => game.commonsFile && isCredited(game) && !seen.has(game.commonsFile));

		if (unseen.length) console.warn(`Credited, and in no picture: ${unseen.map(({ name }) => name).join(', ')}`);
	}
} finally {
	await cleanUp();
}
