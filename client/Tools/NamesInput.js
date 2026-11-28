import { Label, Notify, TagList, showFieldError } from '@vanilla-bean/components';

import { changePlay, play } from './play';
import { nameProblem } from './names';

const PLACEHOLDERS = { players: 'Add a player', teams: 'Add a team' };

/**
 * The table's players, or its teams: one list shared by every scorecard and picker, and by every phone at the table
 * @param {'players'|'teams'} list which list
 * @param {object} [options] passed on to the Label
 * @returns {Label} the labelled list
 */
export default function NamesInput(list, options = {}) {
	const names = new TagList({
		value: [...play.state[list]],
		accept: value => {
			const problem = nameProblem(value) || (play.state[list].includes(value) && `"${value}" is already playing`);

			if (!problem) return true;

			// Said after TagList's own "Can't add", which doesn't say why
			queueMicrotask(() => showFieldError({ owner: names, field: names.tagInput.elem, messages: [problem] }));

			return false;
		},
		onChange: ({ value }) => {
			try {
				changePlay([{ op: list, value }]);
			} catch (error) {
				names.options.value = [...play.state[list]];
				new Notify({ intent: 'warning', content: `Not changed: ${error.message}` });
			}
		},
	});

	names.tagInput.options.placeholder = PLACEHOLDERS[list];

	// Another tool, or another phone, changing the list redraws this one; its own change is already drawn
	const { unsubscribe } = play.subscribe({
		key: 'state',
		callback: state => {
			if (state[list].join('\n') !== names.options.value.join('\n')) names.options.value = [...state[list]];
		},
	});

	names.addCleanup('names', unsubscribe);

	return new Label({ label: list === 'players' ? 'Players' : 'Teams', ...options }, names);
}
