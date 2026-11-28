import { Router } from '@vanilla-bean/components';

import context from './context';
import Games from './Games/Games';
import GamePage from './GamePage/GamePage';
import { registerRouter } from './navigate';
import { paths } from './paths';
import ToolsPage from './Tools/ToolsPage';

const router = new Router({
	mode: 'history',
	views: { [paths.library]: Games, [paths.game]: GamePage, [paths.tools]: ToolsPage },
	// Keys typed before the library's search box exists seed it. Typed on any other view they belong to nobody, and
	// surfaced as a search on the way back to the library: a page of rules typed in before the first visit there.
	onRenderView: route => {
		if (route !== paths.library) context.preRenderSearch = null;
	},
});

// Views call navigate() from ./navigate; this is the end that supplies it
registerRouter(router);

export default router;
