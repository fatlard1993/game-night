import {
	Button,
	Component,
	Elem,
	Input,
	Label,
	Select,
	randInt,
	styled,
	tactileResponse,
} from '@vanilla-bean/components';

import { settingsFor, specSignature } from './toolState';

const SIDES = [4, 6, 8, 10, 12, 20, 100];
const COUNTS = Array.from({ length: 12 }, (_, index) => index + 1);

const Tray = styled(
	Component,
	({ colors, fontSize, radius, space }) => `
		display: flex;
		flex-wrap: wrap;
		gap: ${space.sm};
		margin: 0 0 ${space.md};

		.die {
			width: 56px;
			height: 56px;
			padding: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			font-size: ${fontSize.xxl};
			font-weight: bold;
			border-radius: ${radius.lg};
			border: 2px solid ${colors.border};
			background-color: ${colors.raised};
		}

		.die[aria-pressed='true'] {
			border-color: ${colors.selected};
			color: ${colors.selected};
		}

		&.rolling .die:not([aria-pressed='true']) {
			animation: tumble 0.3s ease-out;
		}

		@keyframes tumble {
			0% { transform: rotate(-25deg) scale(0.8); }
			60% { transform: rotate(10deg) scale(1.05); }
			100% { transform: none; }
		}

		@media (prefers-reduced-motion: reduce) {
			&.rolling .die { animation: none !important; }
		}
	`,
);

const Controls = styled(
	Component,
	({ space }) => `
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: ${space.md};

		& > .setting {
			width: auto;
			margin: 0;
		}

		select {
			width: auto;
		}
	`,
);

const Result = styled(
	Component,
	({ colors, space }) => `
		color: ${colors.muted};
		margin: 0 0 ${space.sm};
		min-height: 1.5em;
	`,
);

const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

/**
 * A handful of dice: roll them all, or with hold on, keep some aside between rolls by pressing them. How many, how many
 * sides and whether dice can be held are the game's to start with and the table's to change; dice with `faces` (poker
 * dice) keep their faces.
 */
export default class Dice extends Component {
	static schema = {
		spec: {},
		storage: {},
	};

	build() {
		const { spec, storage } = this.options;
		const saved = settingsFor(storage.read(), spec);
		const sides = inRange(saved.sides, 2, 100) ? saved.sides : spec.sides;
		const faceCount = spec.faces?.length ?? sides;

		this.state = {
			count: inRange(saved.count, 1, 12) ? saved.count : spec.count,
			sides: spec.faces ? undefined : sides,
			hold: typeof saved.hold === 'boolean' ? saved.hold : !!spec.hold,
			values:
				Array.isArray(saved.values) && saved.values.every(value => inRange(value, 1, faceCount)) ? saved.values : [],
			held: Array.isArray(saved.held) ? saved.held.map(Boolean) : [],
		};

		this.tray = new Tray({ appendTo: this });
		this.result = new Result({ appendTo: this, 'aria-live': 'polite' });

		const controls = new Controls({ appendTo: this });

		new Button({ appendTo: controls, icon: 'dice', textContent: 'Roll', onPointerPress: () => this.roll() });

		this.releaseButton = new Button({
			appendTo: controls,
			variant: 'flat',
			textContent: 'Release all',
			onPointerPress: () => {
				this.state.held = [];
				this.save();
				this.draw();
			},
		});

		new Label(
			{ appendTo: controls, addClass: 'setting', label: 'Dice', variant: 'inline' },
			new Select({
				options: COUNTS.map(String),
				value: String(this.state.count),
				onChange: ({ value }) => this.setCount(Number(value)),
			}),
		);

		if (!spec.faces) {
			// A size the game asked for that isn't a common die is listed too, so the control shows what's rolled
			const sizes = [...new Set([...SIDES, this.state.sides])].sort((a, b) => a - b);

			new Label(
				{ appendTo: controls, addClass: 'setting', label: 'Sides', variant: 'inline' },
				new Select({
					options: sizes.map(size => ({ label: `d${size}`, value: String(size) })),
					value: String(this.state.sides),
					onChange: ({ value }) => {
						this.state.sides = Number(value);
						this.state.values = [];
						this.state.held = [];
						this.save();
						this.draw();
					},
				}),
			);
		}

		new Label(
			{ appendTo: controls, addClass: 'setting', label: 'Hold dice', variant: 'inline-after' },
			new Input({
				type: 'checkbox',
				value: this.state.hold,
				onChange: ({ value }) => {
					this.state.hold = value;
					if (!value) this.state.held = [];
					this.save();
					this.draw();
				},
			}),
		);

		this.draw();
	}

	face(value) {
		return this.options.spec.faces ? this.options.spec.faces[value - 1] : String(value);
	}

	get faceCount() {
		return this.options.spec.faces?.length ?? this.state.sides;
	}

	setCount(count) {
		this.state.count = count;
		this.state.values = this.state.values.slice(0, count);
		this.state.held = this.state.held.slice(0, count);
		this.save();
		this.draw();
	}

	roll() {
		const { count, held, hold } = this.state;

		this.state.values = Array.from({ length: count }, (_, index) =>
			hold && held[index] && this.state.values[index] ? this.state.values[index] : randInt(1, this.faceCount),
		);
		this.save();
		this.draw({ rolled: true });
		tactileResponse();
	}

	save() {
		const { count, sides, hold, values, held } = this.state;

		this.options.storage.write({ spec: specSignature(this.options.spec), count, sides, hold, values, held });
	}

	draw({ rolled = false } = {}) {
		const { count, values, held, hold } = this.state;

		this.tray.empty();
		this.tray.removeClass('rolling');
		this.releaseButton.elem.hidden = !hold;

		for (let index = 0; index < count; index++) {
			const value = values[index];
			const text = value ? this.face(value) : '·';

			// A die that can be held is a toggle; one that can't is only a face to read
			if (hold && value) {
				new Button({
					appendTo: this.tray,
					addClass: 'die',
					variant: 'flat',
					textContent: text,
					pressed: !!held[index],
					'aria-label': `Die ${index + 1}: ${text}${held[index] ? ', held' : ''}`,
					onPointerPress: () => {
						this.state.held[index] = !this.state.held[index];
						this.save();
						this.draw();
					},
				});
			} else {
				new Elem({ appendTo: this.tray, addClass: 'die', textContent: text });
			}
		}

		if (rolled) {
			// Read between the class coming off and going back on, so a second quick roll tumbles too
			void this.tray.elem.offsetWidth;
			this.tray.addClass('rolling');
		}

		this.result.elem.textContent = this.describe();
	}

	describe() {
		const { values, held, hold } = this.state;

		if (values.length === 0) return hold ? 'Roll, then press dice to hold them' : '';

		const faces = values.map(value => this.face(value)).join(', ');
		const heldCount = hold ? held.filter(Boolean).length : 0;
		const total = this.options.spec.faces ? '' : ` · total ${values.reduce((sum, value) => sum + value, 0)}`;

		return `Rolled ${faces}${total}${heldCount ? ` · ${heldCount} held` : ''}`;
	}
}
