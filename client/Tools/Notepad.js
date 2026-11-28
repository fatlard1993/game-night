import { Button, Component, Input, Label, Notify, debounce, styled } from '@vanilla-bean/components';

import { UNDO_MS } from './undo';

const Pad = styled(
	Input,
	({ fontSize }) => `
		width: 100%;
		min-height: 160px;
		resize: vertical;
		font-size: ${fontSize.md};
	`,
);

/**
 * Free notes for a game, kept on this device as typed; clearing them can be undone.
 */
export default class Notepad extends Component {
	static schema = {
		spec: {},
		storage: {},
	};

	build() {
		const { storage, spec } = this.options;
		this.save = debounce(value => storage.write(value || undefined), 300);

		this.pad = new Pad({
			tag: 'textarea',
			height: 6,
			value: storage.read(''),
			placeholder: 'Words guessed, bids, who owes whom',
			onInput: ({ value }) => this.save(value),
		});

		this.append(
			new Label({ label: spec.label || 'Notes' }, this.pad),
			new Button({
				variant: 'flat',
				size: 'small',
				icon: 'eraser',
				textContent: 'Clear notes',
				onPointerPress: () => this.clear(),
			}),
		);
	}

	clear() {
		const previous = this.pad.options.value;

		if (!previous) return;

		// A save still waiting on the last keystroke would write the notes straight back
		this.save.cancel();
		this.pad.options.value = '';
		this.options.storage.write(undefined);

		new Notify({
			intent: 'info',
			content: 'Notes cleared',
			timeout: UNDO_MS,
			actions: [
				{
					textContent: 'Undo',
					onPointerPress: () => {
						this.pad.options.value = previous;
						this.options.storage.write(previous);
					},
				},
			],
		});
	}
}
