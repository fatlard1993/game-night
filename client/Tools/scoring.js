// A blank cell counts as 0

const valueOf = entry => (Number.isFinite(entry) ? entry : 0);

/**
 * One column of a sheet: every row's value by label, and the total of its scored and bonus rows (not its sums)
 * @param rows the sheet's rows
 * @param entries `{ [rowLabel]: { [name]: number } }`
 * @param player whose column
 * @returns {{ values: object, total: number }} the column
 */
export const sheetColumn = (rows, entries, player) => {
	const values = {};
	let total = 0;

	for (const row of rows) {
		if (row.sum) {
			values[row.label] = row.sum.reduce((sum, label) => sum + values[label], 0);
		} else if (row.bonus !== undefined) {
			values[row.label] = values[row.when] >= row.atLeast ? row.bonus : 0;
			total += values[row.label];
		} else {
			values[row.label] = valueOf(entries?.[row.label]?.[player]);
			total += values[row.label];
		}
	}

	return { values, total };
};

/**
 * @param rounds `[{ [name]: number }]`
 * @param players the columns
 * @returns {object} each column's total by name
 */
export const roundTotals = (rounds, players) =>
	Object.fromEntries(players.map(player => [player, rounds.reduce((sum, round) => sum + valueOf(round?.[player]), 0)]));

/**
 * Who's ahead (more than one on a tie), and whether anyone has reached the target. Nobody leads before a score.
 * @param totals each column's total by name
 * @param options how it's won
 * @param options.lowWins the lowest total leads
 * @param options.target a total that ends the game
 * @param options.started whether any score is written yet
 * @returns {{ leaders: string[], over: boolean }} the standings
 */
export const standings = (totals, { lowWins = false, target, started = true } = {}) => {
	const scores = Object.values(totals);

	if (!started || scores.length === 0) return { leaders: [], over: false };

	const best = lowWins ? Math.min(...scores) : Math.max(...scores);
	const leaders = Object.keys(totals).filter(player => totals[player] === best);
	const over = target !== undefined && scores.some(score => score >= target);

	return { leaders, over };
};
