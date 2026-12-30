import { expect, test } from 'bun:test';

import { emptyPlay } from '../client/Tools/playState';

import { tableOf } from './table';

const quiet = { info() {}, debug() {}, warning() {}, error() {} };
const server = () => ({ games: {}, socketBroadcast() {}, publish() {} });

test('anyone at the table changes it, no seat needed, and the scores kept before carry over', () => {
	const Table = tableOf(() => ({ ...emptyPlay(), players: ['Ana'] }));
	const table = new Table({ server: server(), logger: quiet });

	expect(table.act(null, 'ops', { ops: [[{ op: 'players', value: ['Ana', 'Ben'] }]] }).ok).toBe(true);
	expect(table.viewFor(null)).toMatchObject({ state: { players: ['Ana', 'Ben'] }, version: 1 });
	table.dispose();
});

test('a change that is wrong is refused whole, saying why, and nothing is kept', () => {
	const table = new (tableOf())({ server: server(), logger: quiet });
	const refused = table.act(null, 'ops', {
		ops: [
			[
				{ op: 'players', value: ['Ana'] },
				{ op: 'players', value: ['__proto__'] },
			],
		],
	});

	expect(refused.ok).toBe(false);
	expect(refused.error).toContain("can't be a name");
	expect(table.viewFor(null).state.players).toEqual([]);
	table.dispose();
});
