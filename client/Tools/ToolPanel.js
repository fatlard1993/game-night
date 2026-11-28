import { Component, Tabs, styled } from '@vanilla-bean/components';

import Dice from './Dice';
import Notepad from './Notepad';
import Picker from './Picker';
import Scorecard from './Scorecard';
import Timer from './Timer';
import { TOOL_ICONS, TOOL_LABELS } from './toolSpecs';
import { toolKeys, toolStorage } from './toolState';

const PanelArea = styled(
	Component,
	({ space }) => `
		padding: ${space.md} 0 0;
	`,
);

const Caption = styled(
	Component,
	({ colors, space }) => `
		color: ${colors.muted};
		margin: 0 0 ${space.sm};
	`,
);

const TOOLS = { scorecard: Scorecard, dice: Dice, timer: Timer, notepad: Notepad, picker: Picker };

/**
 * A set of tools, one tab each, remembering which was last open. A single tool is shown without tabs, its label above
 * it.
 * @param options the panel's options
 * @param options.tools the tools, normalized and with presets resolved
 * @param options.scope whose tools: a game's id, or 'general'
 * @param options.title what a timer's alarm names: the game, or Tools
 */
export default class ToolPanel extends Component {
	static schema = {
		tools: { default: [] },
		scope: {},
		title: {},
	};

	build() {
		const { tools, scope, title } = this.options;
		const keys = toolKeys(tools);
		const panels = tools.map((spec, index) => {
			const Tool = TOOLS[spec.tool];

			// Scores are the table's, by scope and key; the rest keep their state on this device
			const own =
				spec.tool === 'scorecard'
					? { scope, toolKey: keys[index] }
					: { storage: toolStorage(scope, keys[index]), ...(spec.tool === 'timer' && { title }) };

			return new Tool({ spec, ...own });
		});

		if (panels.length === 1) {
			if (tools[0].label) new Caption({ appendTo: this, textContent: tools[0].label });
			this.append(panels[0]);

			return;
		}

		const lastTab = toolStorage(scope, 'tab');

		this.append(
			new Tabs({
				tabs: tools.map((spec, index) => ({
					id: keys[index],
					label: spec.label || TOOL_LABELS[spec.tool],
					icon: TOOL_ICONS[spec.tool],
				})),
				selected: lastTab.read(keys[0]),
				panels: Object.fromEntries(panels.map((panel, index) => [keys[index], panel])),
				onChange: ({ value }) => lastTab.write(value),
			}),
			// Tabs shows and hides the panels it's given; they go on the page here
			new PanelArea({ append: panels }),
		);
	}
}
