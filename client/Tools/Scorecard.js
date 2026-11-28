import {
	Button,
	Component,
	Elem,
	FormDialog,
	Input,
	Label,
	Notify,
	Select,
	Table,
	randFromArray,
	styled,
} from '@vanilla-bean/components';

import NamesInput from './NamesInput';
import { changePlay, followPlay, play } from './play';
import { nameProblem } from './names';
import { toolScores } from './playState';
import { roundTotals, sheetColumn, standings } from './scoring';
import { settingsFor, specSignature } from './toolState';
import { UNDO_MS } from './undo';

const Board = styled(
	Component,
	({ colors, space }) => `
		overflow-x: auto;
		margin: ${space.md} 0 ${space.sm};

		table {
			width: auto;
			min-width: 100%;
		}

		th, td {
			white-space: nowrap;
		}

		/* The row names stay in sight while the columns scroll */
		th:first-child, td:first-child {
			position: sticky;
			left: 0;
			z-index: 1;
			background-color: ${colors.surface};
		}

		input, select {
			width: 4.5em;
		}

		.computed td {
			color: ${colors.muted};
		}

		.leading {
			color: ${colors.selected};
			font-weight: bold;
		}
	`,
);

const Line = styled(
	Component,
	({ colors, space }) => `
		color: ${colors.muted};
		margin: ${space.sm} 0;

		&:empty {
			display: none;
		}
	`,
);

const Row = styled(
	Component,
	({ space }) => `
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: ${space.sm};
		margin: ${space.sm} 0 0;
	`,
);

const list = names => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * Who's ahead, in words: "Ana leads with 42", "Ana and Ben tie at 10", "Game over: Ben wins with 40"
 * @param totals each column's total
 * @param rules how it's won: lowWins and target
 * @param started whether anything is written yet
 * @returns {string} the line
 */
export const describeStandings = (totals, rules, started) => {
	const { leaders, over } = standings(totals, { ...rules, started });
	const goal = Number.isFinite(rules.target) ? ` · ${rules.target} ends the game` : '';

	if (leaders.length === 0) return `${rules.lowWins ? 'Lowest' : 'Highest'} total wins${goal}`;

	const score = totals[leaders[0]];

	if (over) return `Game over: ${list(leaders)} ${leaders.length > 1 ? 'tie' : 'wins'} with ${score}`;
	if (leaders.length > 1) return `${list(leaders)} tie at ${score}${goal}`;

	return `${leaders[0]} leads with ${score}${goal}`;
};

// Map keys for a cell: any row label and any name, without a separator either could contain
const cellKey = (row, name) => JSON.stringify([row, name]);

const isComputed = row => !!row && (row.sum || row.bonus !== undefined);

/**
 * A score sheet kept by the whole table: a column per player (or per team), shared by every phone through the
 * server. With `rows` it's a sheet of categories, some adding up others (Yahtzee); without, rounds of free scoring
 * added down the column (Hearts, Rummy). How it's won comes from the game and can be changed at the table.
 */
export default class Scorecard extends Component {
	static schema = {
		spec: {},
		// Whose scores: a game's id, or 'general'
		scope: {},
		// This scorecard's key in its game's list
		toolKey: { default: 'scorecard' },
	};

	get isSheet() {
		return !!this.options.spec.rows;
	}

	get scores() {
		return toolScores(play.state, this.options.scope, this.options.toolKey);
	}

	// The game's rules, with whatever the table changed since the game last changed them
	get rules() {
		const { spec } = this.options;
		const table = settingsFor(this.scores.settings, spec);

		return {
			lowWins: table.lowWins ?? !!spec.lowWins,
			target: table.target === undefined ? spec.target : (table.target ?? undefined),
			by: table.by ?? (spec.teams ? 'teams' : 'players'),
		};
	}

	get names() {
		return play.state[this.rules.by];
	}

	build() {
		this.namesSlot = new Component({ appendTo: this });
		this.settingsSlot = new Component({ appendTo: this });
		this.board = new Board({ appendTo: this });
		this.status = new Line({ appendTo: this, role: 'status' });
		this.first = new Line({ appendTo: this, 'aria-live': 'polite' });

		const controls = new Row({ appendTo: this });

		if (!this.isSheet) {
			new Button({
				appendTo: controls,
				icon: 'plus',
				textContent: 'Add a round',
				onPointerPress: () => {
					this.setScores({ ...this.scores, rounds: [...this.scores.rounds, {}] });
					this.board.elem.querySelector('tbody tr:last-child input')?.focus();
				},
			});
		}

		new Button({
			appendTo: controls,
			variant: 'flat',
			icon: 'shuffle',
			textContent: 'Pick who goes first',
			onPointerPress: () => {
				const name = randFromArray(this.names);

				this.first.elem.textContent = name ? `${name} goes first` : '';
			},
		});

		new Button({
			appendTo: controls,
			variant: 'flat',
			icon: 'eraser',
			textContent: 'Clear scores',
			onPointerPress: () => this.clear(),
		});

		followPlay(this);

		const { unsubscribe } = play.subscribe({ key: 'state', callback: () => this.follow() });

		this.addCleanup('play', unsubscribe);
		this.drawAll();
	}

	// What the board's shape depends on; anything else arriving from another phone is only new numbers
	shape() {
		return JSON.stringify([this.rules, this.names, this.isSheet ? 0 : this.scores.rounds.length]);
	}

	follow() {
		if (this.shape() !== this.drawnShape) {
			this.drawAll();

			return;
		}

		const focused = document.activeElement;

		for (const [key, input] of this.cells) {
			// The cell being typed in keeps what's typed; the rest show the table's numbers
			if (input.elem === focused) continue;

			const [row, name] = JSON.parse(key);
			const value = this.cellValue(row, name);

			const shown = input instanceof Select ? String(value) : value;

			input.options.value = value === undefined ? '' : shown;
		}

		this.refresh();
	}

	setScores(value) {
		try {
			changePlay([{ op: 'tool', scope: this.options.scope, tool: this.options.toolKey, value }]);
		} catch (error) {
			new Notify({ intent: 'warning', content: `Not kept: ${error.message}` });
		}
	}

	setRules(change) {
		this.setScores({
			...this.scores,
			settings: { ...this.rules, ...change, spec: specSignature(this.options.spec) },
		});
	}

	clear() {
		const previous = structuredClone(this.scores);

		this.setScores({ settings: previous.settings });

		new Notify({
			intent: 'info',
			content: 'Scores cleared',
			timeout: UNDO_MS,
			actions: [{ textContent: 'Undo', onPointerPress: () => this.setScores(previous) }],
		});
	}

	removeRound(index) {
		const previous = structuredClone(this.scores);

		this.setScores({ ...previous, rounds: previous.rounds.filter((_, at) => at !== index) });

		new Notify({
			intent: 'info',
			content: `Round ${index + 1} removed`,
			timeout: UNDO_MS,
			actions: [{ textContent: 'Undo', onPointerPress: () => this.setScores(previous) }],
		});
	}

	rename(name) {
		const { by } = this.rules;

		new FormDialog({
			header: `Rename ${name}`,
			size: 'fit',
			data: { name },
			inputs: [
				{
					key: 'name',
					validate: value =>
						nameProblem(value) ||
						(value.trim() !== name && play.state[by].includes(value.trim()) && `"${value.trim()}" is already playing`),
				},
			],
			onSave: ({ name: to }) => {
				try {
					changePlay([{ op: 'rename', list: by, from: name, to: to.trim() }]);
				} catch (error) {
					return error.message;
				}
			},
		});
	}

	cellValue(row, name) {
		const { rounds, sheet } = this.scores;
		const cells = typeof row === 'number' ? rounds[row] : sheet[row];

		return cells && Object.hasOwn(cells, name) ? cells[name] : undefined;
	}

	writeCell(row, name, value) {
		const where = typeof row === 'number' ? { round: row } : { row };

		try {
			changePlay([{ op: 'cell', scope: this.options.scope, tool: this.options.toolKey, ...where, name, value }]);
		} catch (error) {
			new Notify({ intent: 'warning', content: `Not kept: ${error.message}` });
		}
	}

	// A number cell; blank is "not scored yet", which counts as 0 but reads apart from a scored 0
	cell({ row, name, label, choices, step }) {
		const value = this.cellValue(row, name);
		const ariaLabel = `${name}, ${label}`;
		const input = choices
			? new Select({
					'aria-label': ariaLabel,
					options: [{ label: '–', value: '' }, ...choices.map(String)],
					value: value === undefined ? '' : String(value),
					onChange: ({ value: picked }) => this.writeCell(row, name, picked === '' ? null : Number(picked)),
				})
			: new Input({
					type: 'number',
					'aria-label': ariaLabel,
					step: step ?? 'any',
					value: value ?? '',
					onInput: ({ value: typed }) =>
						this.writeCell(row, name, typed === '' || !Number.isFinite(Number(typed)) ? null : Number(typed)),
				});

		this.cells.set(cellKey(row, name), input);

		return input;
	}

	drawAll() {
		const { rules } = this;

		// Rebuilt only for the other list: rebuilt per name, it would take the field from under the next name being typed
		if (this.namesShown !== rules.by) {
			this.namesShown = rules.by;
			this.namesSlot.empty();
			this.namesSlot.append(NamesInput(rules.by));
		}

		const shownRules = JSON.stringify(rules);

		if (this.rulesShown !== shownRules) {
			const open = this.settingsSlot.elem.querySelector('.collapsed') === null && this.rulesShown !== undefined;

			this.rulesShown = shownRules;
			this.settingsSlot.empty();
			this.settingsSlot.append(this.settingsGroup(rules, open));
		}

		this.drawBoard();
	}

	settingsGroup(rules, open) {
		const scoreBy = by =>
			new Button({
				variant: 'chip',
				size: 'small',
				textContent: by === 'players' ? 'Players' : 'Teams',
				pressed: rules.by === by,
				onPointerPress: () => this.setRules({ by }),
			});

		return new Label(
			{ label: 'Scoring', variant: 'collapsible', collapsed: !open },
			new Row({
				append: [new Component({ tag: 'span', textContent: 'Score by' }), scoreBy('players'), scoreBy('teams')],
			}),
			new Row({
				append: [
					new Label(
						{ label: 'Lowest total wins', variant: 'inline-after' },
						new Input({
							type: 'checkbox',
							value: rules.lowWins,
							onChange: ({ value }) => this.setRules({ lowWins: value }),
						}),
					),
					new Label(
						{ label: 'Game ends at', variant: 'inline' },
						new Input({
							type: 'number',
							value: rules.target ?? '',
							onChange: ({ value }) => this.setRules({ target: value === '' ? null : Number(value) }),
						}),
					),
				],
			}),
		);
	}

	drawBoard() {
		const focused = document.activeElement?.getAttribute?.('aria-label');
		const names = this.names;

		this.board.empty();
		this.cells = new Map();
		this.computedCells = new Map();
		this.totalCells = new Map();
		this.drawnShape = this.shape();

		if (names.length === 0) {
			new Line({
				appendTo: this.board,
				textContent: `Add the ${this.rules.by} above to keep score`,
			});
			this.status.elem.textContent = '';

			return;
		}

		const { rounds } = this.scores;
		const rows = this.isSheet
			? this.options.spec.rows.map(row => ({ row: row.label, spec: row }))
			: rounds.map((_, index) => ({ row: index }));

		new Table({
			appendTo: this.board,
			columns: [
				{
					key: 'row',
					content: this.isSheet ? '' : 'Round',
					dataColumn: ({ rowData }) => {
						if (this.isSheet) return { textContent: rowData.row };

						const label = `Round ${rowData.row + 1}`;

						return {
							append: [
								new Component({ tag: 'span', textContent: label }),
								rounds.length > 1 &&
									new Button({
										variant: 'flat',
										size: 'small',
										icon: 'xmark',
										tooltip: `Remove ${label.toLowerCase()}`,
										onPointerPress: () => this.removeRound(rowData.row),
									}),
							].filter(Boolean),
						};
					},
				},
				...names.map(name => ({
					key: `name:${name}`,
					content: new Button({
						variant: 'flat',
						size: 'small',
						textContent: name,
						tooltip: `Rename ${name}`,
						onPointerPress: () => this.rename(name),
					}),
					dataColumn: ({ rowData }) => {
						const { row, spec } = rowData;

						if (isComputed(spec)) {
							const shown = new Elem({ tag: 'span' });

							this.computedCells.set(cellKey(row, name), shown);

							return { append: shown };
						}

						return {
							append: this.cell({
								row,
								name,
								label: typeof row === 'number' ? `Round ${row + 1}` : row,
								choices: spec?.choices,
								step: spec?.step,
							}),
						};
					},
				})),
			],
			data: rows,
			footer: [
				{ key: 'row', content: 'Total' },
				...names.map(name => {
					const shown = new Elem({ tag: 'span' });

					this.totalCells.set(name, shown);

					return { key: `name:${name}`, append: shown };
				}),
			],
		});

		// A computed row reads as a subtotal, not a place to write
		if (this.isSheet) {
			this.board.elem.querySelectorAll('tbody tr').forEach((rowElem, index) => {
				if (isComputed(rows[index].spec)) rowElem.classList.add('computed');
			});
		}

		// Redrawn under someone typing (another phone added a round): the cell they were in takes the focus back
		if (focused)
			[...this.cells.values()].find(input => input.elem.getAttribute('aria-label') === focused)?.elem.focus();

		this.refresh();
	}

	refresh() {
		const names = this.names;
		const { spec } = this.options;
		const { rounds, sheet } = this.scores;
		const rules = this.rules;

		if (names.length === 0) return;

		let totals;
		let started;

		if (this.isSheet) {
			const columns = new Map(names.map(name => [name, sheetColumn(spec.rows, sheet, name)]));

			for (const [key, shown] of this.computedCells) {
				const [row, name] = JSON.parse(key);

				shown.elem.textContent = String(columns.get(name).values[row]);
			}

			totals = Object.fromEntries(names.map(name => [name, columns.get(name).total]));
			started = names.some(name => Object.values(sheet).some(cells => Number.isFinite(cells?.[name])));
		} else {
			totals = roundTotals(rounds, names);
			started = rounds.some(round => names.some(name => Number.isFinite(round?.[name])));
		}

		const { leaders } = standings(totals, { ...rules, started });

		for (const [name, shown] of this.totalCells) {
			shown.elem.textContent = String(totals[name]);
			shown.toggleClass('leading', leaders.includes(name));
		}

		const line = describeStandings(totals, rules, started);

		this.status.elem.textContent = spec.label ? `${spec.label}: ${line}` : line;
	}
}
