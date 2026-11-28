import { Button, Content, Dialog, Link, Toolbar, View, theme } from '@vanilla-bean/components';

import context from '../context';

import { changePlay } from './play';
import ToolPanel from './ToolPanel';
import { TOOL_TYPES, normalizeTools } from './toolSpecs';

const GENERAL_TOOLS = normalizeTools(TOOL_TYPES.map(tool => ({ tool })));

export default class ToolsPage extends View {
	build() {
		const header = new Toolbar({ appendTo: this, variant: 'bar', wrap: false, heading: 'Tools' });

		new Link({
			appendTo: header,
			addClass: 'start',
			variant: 'flat',
			icon: 'arrow-left',
			href: context.subscriber('libraryUrl', url => url),
			title: 'Back to library',
			tooltip: false,
		});

		const newNight = new Button({
			appendTo: header,
			variant: 'flat',
			icon: 'moon',
			textContent: 'Start a new night',
			onPointerPress: async () => {
				const confirmed = await Dialog.confirm({
					intent: 'danger',
					header: 'Start a new night?',
					body: "This clears tonight's players, teams and every game's scores, on every phone at the table.",
					confirmLabel: 'Clear the night',
					cancelLabel: 'Keep playing',
				});

				if (confirmed) changePlay([{ op: 'reset' }]);
			},
		});

		// On a phone the words would crowd the heading out of the bar; there it's an icon its tooltip names
		const phone = window.matchMedia(theme.media.phone);
		const fit = () =>
			newNight.setOptions(
				phone.matches
					? { textContent: '', tooltip: 'Start a new night' }
					: { tooltip: false, textContent: 'Start a new night' },
			);

		fit();
		phone.addEventListener('change', fit);
		this.addCleanup('newNightFit', () => phone.removeEventListener('change', fit));

		new ToolPanel({
			appendTo: new Content({ appendTo: this, column: true, style: { paddingBlock: theme.space.md } }),
			tools: GENERAL_TOOLS,
			scope: 'general',
			title: 'Tools',
		});
	}
}
