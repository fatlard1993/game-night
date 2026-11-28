import {
	View,
	Elem,
	Button,
	Card,
	Content,
	Dialog,
	EmptyState,
	Form,
	Icon,
	Link,
	SectionLabel,
	TagList,
	Toolbar,
	styled,
	Component,
	theme,
	failureReason,
} from '@vanilla-bean/components';

import { getGame, getGames, updateGame, gameFileUrl } from '../api';
import { navigate } from '../navigate';
import context from '../context';
import { gamePath, paths } from '../paths';
import Markdown from '../Markdown';
import { safeUrl } from '../safeUrl';
import GameDialog from '../Games/GameDialog/GameDialog';
import LoginDialog from '../Games/LoginDialog';
import confirmDeleteGame from '../Games/confirmDeleteGame';
import { coverIcon, gameMetaLabel, gameImageIds, gameAttachmentIds, relatedGames } from '../Games/gameModel';
import ToolPanel from '../Tools/ToolPanel';
import { toolsForGame } from '../Tools/toolSpecs';

import MarkdownEditor from './MarkdownEditor';

// click isn't in the default event set; the back link wants full click semantics
// so middle/modified clicks open in a new tab while plain clicks stay in-app
const Body = styled(
	Component,
	({ space }) => `
		padding: ${space.md} 0 ${space.lg};
	`,
);

const Meta = styled(
	Component,
	({ colors, space }) => `
		color: ${colors.muted};
		margin: 0 0 ${space.sm};
	`,
);

const Section = styled(
	Component,
	({ space }) => `
		margin: 0 0 ${space.lg};
	`,
);

const Gallery = styled(
	Component,
	({ radius, space }) => `
		display: flex;
		flex-wrap: wrap;
		gap: ${space.sm};
		margin: 0 0 ${space.lg};

		a {
			display: block;
			line-height: 0;
		}

		img {
			max-height: 200px;
			max-width: 100%;
			border-radius: ${radius.md};
		}
	`,
);

const EditBar = styled(
	Component,
	({ space }) => `
		display: flex;
		gap: ${space.md};
		margin: 0 0 ${space.md};
	`,
);

const Heading = styled(
	Component,
	({ space }) => `
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: ${space.sm};
		margin: 0 0 ${space.sm};
	`,
);

const RelatedRow = styled(
	Component,
	({ space }) => `
		display: flex;
		flex-wrap: wrap;
		gap: ${space.sm};
	`,
);

const RelatedCard = styled(
	Card,
	({ colors, fontSize, radius, space }) => `
		display: flex;
		align-items: center;
		gap: ${space.sm};
		padding: ${space.xs} ${space.md} ${space.xs} ${space.xs};

		img, .icon {
			width: 36px;
			height: 36px;
			object-fit: cover;
			border-radius: ${radius.sm};
		}

		.icon {
			display: flex;
			align-items: center;
			justify-content: center;
			font-size: ${fontSize.xl};
			color: ${colors.alpha(colors.gray, 0.8)};
			background-color: ${colors.alpha(colors.black, 0.4)};
		}
	`,
);

export default class GamePage extends View {
	constructor(options) {
		super({
			onConnected: () => this.load(),
			...options,
		});
	}

	build() {
		this.header = new Toolbar({ appendTo: this, variant: 'bar', wrap: false });
		this.content = new Content({ appendTo: this, column: true });

		// Until both fetches land; renderContent empties it
		new EmptyState({ appendTo: this.content, loading: true });
	}

	async load() {
		// A re-render rebuilds the editors from the server's copy, so a background refetch
		// landing mid-sentence would take the sentence with it. Whatever arrives is kept; the
		// editors pick it up when they close.
		const repaint = () => {
			if (this.loaded && !this.editing) this.renderContent();
		};

		const receiveGame = response => {
			this.game = response;

			// The initial response also lands here; loaded gates a redundant first paint
			repaint();
		};

		const receiveGames = response => {
			this.games = response;

			repaint();
		};

		// The full library rides along for the related-games section; both fetches in parallel,
		// first paint waits on the slower of the two instead of the sum
		[this.game, this.games] = await Promise.all([
			getGame(this.options.id, { onSuccess: receiveGame, onError: receiveGame, scope: this.signal }),
			getGames({ onSuccess: receiveGames, onError: receiveGames, scope: this.signal }),
		]);

		this.loaded = true;

		// Logging in or out reshapes the header; while editing it waits like any other repaint
		const session = context.subscribe({ key: 'admin', callback: repaint });

		this.addCleanup('sessionSubscription', () => session.unsubscribe());

		this.renderContent();
	}

	// The back arrow is a real link: its href tracks the remembered filtered-library URL, and the router takes a plain
	// click on it in-app. It is flat: an icon-only control, never the page's main action
	_backLink(options) {
		return new Link({
			variant: 'flat',
			href: context.subscriber('libraryUrl', url => url),
			title: 'Back to library',
			tooltip: false,
			...options,
		});
	}

	renderContent() {
		// A failed request leaves an Error in body, which is truthy; rendering it as a game gave
		// a page with an undefined name and no content instead of saying what went wrong. A 404 is
		// its own case: a deleted game or a mistyped link, which no retry fixes.
		const notFound = this.game?.status === 'error' && this.game.response?.status === 404;
		const failed = this.game?.status === 'error' && !notFound;
		const game = failed || notFound ? null : this.game.body;

		// A score being typed when a refetch repaints the page keeps its cursor: the tools are moved, and focus isn't
		const typing = this.toolPanel?.panel.elem.contains(document.activeElement) ? document.activeElement : null;

		this.header.empty();
		this.header.elem.style.display = game ? '' : 'none';
		this.content.empty();

		if (!game) {
			this.toolPanel = null;

			new EmptyState({
				appendTo: this.content,
				icon: failed ? 'triangle-exclamation' : 'dice',
				title: failed ? 'Could not load this game' : 'Game not found',
				message: failed ? failureReason(this.game) : 'It may have been deleted, or the link is off',
				action: failed ? { textContent: 'Try again', onPointerPress: () => this.game.refetch?.() } : undefined,
				// Filled only when it's the one way on; beside Try again it steps back
				append: this._backLink({ textContent: 'Back to library', variant: failed ? 'flat' : 'button' }),
			});

			return;
		}

		this._renderHeader(game);

		this.body = new Body({ appendTo: this.content });

		if (this.editing) {
			// Only the readme shows the tools; left off this paint, the library discards them
			this.toolPanel = null;
			this._renderEditor(game);
		} else {
			this._renderReadme(game);
		}

		if (typing?.isConnected) typing.focus();
	}

	_renderHeader(game) {
		this.header.options.heading = game.name;

		this._backLink({ appendTo: this.header, addClass: 'start', icon: 'arrow-left' });

		// Editing writes, and every write needs an admin session; without one the page is
		// read-only rather than offering buttons the server would refuse. Edit is the page's main action, filled; the
		// rest are flat
		if (!this.editing && context.admin) {
			new Button({
				appendTo: this.header,
				icon: 'pen',
				textContent: 'Edit',
				title: 'Edit description & rules',
				onPointerPress: () => {
					this.editing = true;
					this.renderContent();
				},
			});
			const details = new Button({
				appendTo: this.header,
				variant: 'flat',
				icon: 'gear',
				textContent: 'Edit details',
				onPointerPress: () => new GameDialog({ game, onDeleted: () => navigate(context.libraryUrl) }),
			});

			// On a phone the words would cut the game's name in the bar to a few letters; there it is an icon with a
			// tooltip, which names it
			const phone = window.matchMedia(theme.media.phone);
			const fit = () => {
				if (phone.matches) {
					details.options.title = '';
					details.options.textContent = '';
					details.options.tooltip = 'Edit details';
				} else {
					details.options.tooltip = false;
					details.options.textContent = 'Edit details';
					details.options.title = 'Edit metadata, tags, links & files';
				}
			};

			fit();
			phone.addEventListener('change', fit);
			// The header is rebuilt on every repaint; only the newest button listens
			this.replaceCleanup('editDetailsFit', () => phone.removeEventListener('change', fit));
			new Button({
				appendTo: this.header,
				variant: 'flat',
				icon: 'trash',
				title: 'Delete game',
				onPointerPress: () => confirmDeleteGame(game, () => navigate(context.libraryUrl)),
			});
		}

		// A game page is what gets shared as a link, so it is where someone often arrives wanting
		// to fix a typo in the rules. Without this the only way in is back to the library, which
		// nothing on the page says.
		if (!this.editing && !context.admin) {
			new Button({
				appendTo: this.header,
				variant: 'flat',
				icon: 'lock',
				title: 'Admin login',
				onPointerPress: () => new LoginDialog(),
			});
		}
	}

	_renderReadme(game) {
		const meta = gameMetaLabel(game);

		if (meta) new Meta({ appendTo: this.body, textContent: meta });

		if (game.tags?.length > 0) {
			new Section({ appendTo: this.body, append: new TagList({ readOnly: true, value: game.tags }) });
		}

		this._renderTools(game);

		const imageIds = gameImageIds(game);

		if (imageIds.length > 0) {
			new Gallery({
				appendTo: this.body,
				append: imageIds.map(
					fileId =>
						new Link({
							href: gameFileUrl(game.id, fileId),
							target: '_blank',
							append: new Elem({
								tag: 'img',
								src: gameFileUrl(game.id, fileId),
								alt: game.files[fileId].name,
								loading: 'lazy',
							}),
						}),
				),
			});
		}

		if (game.description) new Markdown({ appendTo: this.body, md: game.description });

		if (game.links?.length > 0) {
			new Section({
				appendTo: this.body,
				append: [
					new SectionLabel({ textContent: 'Links' }),
					...game.links.map(
						({ label, url }) =>
							new Elem({
								style: { margin: `0 0 ${theme.space.xs}` },
								// Link urls are stored as typed; the href is an anchor property assignment,
								// so an executable scheme would run on click without this
								append: new Link({ href: safeUrl(url), target: '_blank', textContent: label || url }),
							}),
					),
				],
			});
		}

		if (game.rules) {
			new Section({
				appendTo: this.body,
				append: [new SectionLabel({ textContent: 'Rules' }), new Markdown({ md: game.rules })],
			});
		}

		if (!game.description && !game.rules) {
			new Elem({
				appendTo: this.body,
				style: { margin: `${theme.space.md} 0`, fontStyle: 'italic' },
				textContent: context.admin
					? 'No description or rules yet .. Use the Edit button to write them'
					: 'No description or rules yet',
			});
		}

		const attachmentIds = gameAttachmentIds(game);

		if (attachmentIds.length > 0) {
			new Section({
				appendTo: this.body,
				append: [
					new SectionLabel({ textContent: 'Attachments' }),
					...attachmentIds.map(
						fileId =>
							new Elem({
								style: { margin: `0 0 ${theme.space.xs}` },
								append: new Link({
									href: gameFileUrl(game.id, fileId),
									target: '_blank',
									textContent: game.files[fileId].name,
								}),
							}),
					),
				],
			});
		}

		this._renderRelated(game);
	}

	_renderTools(game) {
		const tools = toolsForGame(game);

		if (tools.length === 0) {
			this.toolPanel = null;

			return;
		}

		// A background refetch repaints the page; the same tools are moved rather than rebuilt, so a die mid-tumble
		// isn't lost to it. A paint that leaves them off lets the library discard them, and forgets them too.
		const key = JSON.stringify(tools);

		try {
			if (this.toolPanel?.key !== key) {
				this.toolPanel = { key, panel: new ToolPanel({ tools, scope: game.id, title: game.name }) };
			}
		} catch (error) {
			// A tool that can't be drawn is no reason to lose the rules under it
			console.error('Could not draw the tools', error);
			this.toolPanel = null;

			return;
		}

		new Section({
			appendTo: this.body,
			append: [
				new Heading({
					append: [
						new SectionLabel({ textContent: 'Play', inRow: true }),
						new Link({ href: paths.tools, size: 'small', variant: 'flat', textContent: 'All tools', tooltip: false }),
					],
				}),
				this.toolPanel.panel,
			],
		});
	}

	_renderRelated(game) {
		const related = relatedGames(game, this.games?.body || {});

		if (related.length === 0) return;

		new Section({
			appendTo: this.body,
			append: [
				new SectionLabel({ textContent: 'Related Games' }),
				new RelatedRow({
					append: related.map(other => {
						const [coverId] = gameImageIds(other);

						return new RelatedCard({
							tag: 'a',
							href: gamePath(other.id),
							append: [
								coverId
									? new Elem({ tag: 'img', src: gameFileUrl(other.id, coverId), alt: other.name, loading: 'lazy' })
									: new Icon({ icon: coverIcon(other) }),
								new Elem({ tag: 'span', textContent: other.name }),
							],
						});
					}),
				}),
			],
		});
	}

	// True when the form holds something the server doesn't have yet
	_editsPending() {
		if (!this.editing || !this.editForm) return false;

		const { description = '', rules = '' } = this._editorBaseline || {};
		const { data } = this.editForm.options;

		return (data.description ?? '') !== description || (data.rules ?? '') !== rules;
	}

	_renderEditor(game) {
		this._editorBaseline = { description: game.description || '', rules: game.rules || '' };

		// Cancel first and quiet, Save last and filled, as in a dialog's footer
		const editBar = new EditBar({
			append: [
				new Button({
					textContent: 'Cancel',
					variant: 'flat',
					onPointerPress: async () => {
						// Rules get written here in long sittings; discarding them on a single stray tap,
						// with no undo and no draft anywhere, is the most expensive slip on the page
						if (
							this._editsPending() &&
							!(await Dialog.confirm({
								intent: 'danger',
								header: 'Discard changes?',
								body: 'Your unsaved edits to the description and rules will be lost.',
								confirmLabel: 'Discard',
								cancelLabel: 'Keep editing',
							}))
						) {
							return;
						}

						this.editing = false;
						this.renderContent();
					},
				}),
				new Button({
					textContent: 'Save',
					onPointerPress: async () => {
						editForm.showFailure();

						const { description, rules } = editForm.options.data;
						const result = await updateGame(game.id, { body: { description, rules } });

						// A failed save keeps the editors (and their text) up instead of
						// silently discarding the edit
						if (!result.response?.ok) {
							editForm.showFailure(`Save failed: ${failureReason(result)}`);

							return;
						}

						this.editing = false;

						// The invalidation-triggered refetch also lands here shortly; render the
						// PATCH response now so leaving edit mode isn't a frame behind
						if (result.body?.id) this.game.body = result.body;

						this.renderContent();
					},
				}),
			],
		});

		// The buttons are the form's own children, so a failed save's line (showFailure) sits between the fields and them
		const editForm = new Form({
			append: editBar,
			data: { ...this._editorBaseline },
			inputs: [
				{
					key: 'description',
					InputComponent: MarkdownEditor,
					placeholder: 'What is this game? Markdown supported...',
				},
				{
					key: 'rules',
					InputComponent: MarkdownEditor,
					placeholder: 'How to play: setup, turns, scoring, winning. Markdown supported...',
				},
			],
		});

		this.editForm = editForm;

		// Covers the tab close, the back button, and the dev hot-reload, none of which route
		// through Cancel
		const warn = event => {
			if (!this._editsPending()) return;

			event.preventDefault();
			event.returnValue = '';
		};

		window.addEventListener('beforeunload', warn);
		// replaceCleanup: renderContent runs again on every background refetch while editing
		this.replaceCleanup('unsavedGuard', () => window.removeEventListener('beforeunload', warn));

		this.body.append(editForm);
	}
}
