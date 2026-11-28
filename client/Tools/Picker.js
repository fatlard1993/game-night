import { Button, Component, randFromArray, styled, tactileResponse } from '@vanilla-bean/components';

import NamesInput from './NamesInput';
import { followPlay, play } from './play';

const Outcome = styled(
	Component,
	({ fontSize, space }) => `
		font-size: ${fontSize.xxl};
		font-weight: bold;
		min-height: 1.5em;
		margin: ${space.md} 0;
	`,
);

const Controls = styled(
	Component,
	({ colors, space }) => `
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: ${space.sm};

		.hint {
			color: ${colors.muted};
		}
	`,
);

/**
 * Settling who goes first, or anything else a coin would: pick one of the players, or flip
 */
export default class Picker extends Component {
	static schema = {
		spec: {},
		storage: {},
	};

	build() {
		this.append(NamesInput('players'));

		const saved = this.options.storage.read('');

		this.outcome = new Outcome({ appendTo: this, role: 'status', textContent: typeof saved === 'string' ? saved : '' });

		const controls = new Controls({ appendTo: this });

		this.pickButton = new Button({
			appendTo: controls,
			icon: 'user',
			textContent: 'Pick a player',
			onPointerPress: () => this.show(randFromArray(play.state.players)),
		});

		new Button({
			appendTo: controls,
			variant: 'flat',
			icon: 'coins',
			textContent: 'Flip a coin',
			onPointerPress: () => this.show(randFromArray(['Heads', 'Tails'])),
		});

		this.hint = new Component({
			appendTo: controls,
			addClass: 'hint',
			textContent: 'Name two players to pick between',
		});

		followPlay(this);

		const { unsubscribe } = play.subscribe({ key: 'state', callback: state => this.fit(state.players) });

		this.addCleanup('players', unsubscribe);
		this.fit(play.state.players);
	}

	fit(players) {
		const enough = players.length >= 2;

		this.pickButton.options.disabled = !enough;
		this.hint.elem.hidden = enough;
	}

	show(text) {
		// Emptied first, so the same answer twice is still announced as a new one
		this.outcome.elem.textContent = '';
		requestAnimationFrame(() => {
			this.outcome.elem.textContent = text;
		});
		this.options.storage.write(text);
		tactileResponse();
	}
}
