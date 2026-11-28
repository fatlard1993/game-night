import { Button, Component, requestWakeLock, styled } from '@vanilla-bean/components';

import { armAlarm } from './alarm';
import { settingsFor, specSignature } from './toolState';

const STEP = 15;

const Face = styled(
	Component,
	({ colors, fonts, space }) => `
		font-family: ${fonts.family.code};
		font-size: 3.5em;
		line-height: 1.1;
		margin: 0 0 ${space.md};
		font-variant-numeric: tabular-nums;

		&.done {
			color: ${colors.danger};
			animation: blink 1s steps(2) infinite;
		}

		@keyframes blink {
			50% { opacity: 0.35; }
		}

		@media (prefers-reduced-motion: reduce) {
			&.done { animation: none; }
		}
	`,
);

const Controls = styled(
	Component,
	({ space }) => `
		display: flex;
		flex-wrap: wrap;
		gap: ${space.sm};
	`,
);

export const formatClock = seconds => {
	const whole = Math.max(0, Math.ceil(seconds));
	const minutes = Math.floor(whole / 60);

	return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
};

const finite = value => (Number.isFinite(value) ? value : null);

/**
 * A countdown: a sand timer for a turn, a round of charades, a speed round. Its alarm is the app's (see alarm.js), so it
 * goes off on any page and after a reload; this shows it, and keeps the screen awake while it runs.
 */
export default class Timer extends Component {
	static schema = {
		spec: {},
		storage: {},
		// What the alarm names when it goes off: the game, or Tools
		title: { default: 'Timer' },
	};

	build() {
		const { spec, storage } = this.options;
		const saved = settingsFor(storage.read(), spec);

		this.state = {
			duration: finite(saved.duration) ?? spec.seconds,
			endsAt: finite(saved.endsAt),
			remaining: finite(saved.remaining),
		};

		this.face = new Face({ appendTo: this, role: 'timer' });

		const controls = new Controls({ appendTo: this });

		this.startButton = new Button({ appendTo: controls, onPointerPress: () => this.toggle() });
		new Button({
			appendTo: controls,
			variant: 'flat',
			icon: 'rotate-left',
			textContent: 'Reset',
			onPointerPress: () => this.reset(),
		});
		new Button({
			appendTo: controls,
			variant: 'flat',
			icon: 'minus',
			tooltip: `${STEP} seconds less`,
			onPointerPress: () => this.adjust(-STEP),
		});
		new Button({
			appendTo: controls,
			variant: 'flat',
			icon: 'plus',
			tooltip: `${STEP} seconds more`,
			onPointerPress: () => this.adjust(STEP),
		});

		const done = ({ detail }) => {
			if (detail !== storage.key) return;

			this.state.endsAt = null;
			this.state.remaining = 0;
			this.stopTicking();
			this.draw();
		};

		window.addEventListener('timer-done', done);
		this.addCleanup('timer', () => {
			window.removeEventListener('timer-done', done);
			this.stopTicking();
		});

		if (this.running) this.startTicking();

		this.draw();
	}

	get running() {
		return this.state.endsAt !== null;
	}

	get secondsLeft() {
		if (this.running) return (this.state.endsAt - Date.now()) / 1000;

		return this.state.remaining ?? this.state.duration;
	}

	toggle() {
		if (this.running) {
			this.state.remaining = this.secondsLeft;
			this.state.endsAt = null;
			this.stopTicking();
		} else {
			// Start on a finished timer runs it again from the top
			const left = this.secondsLeft > 0 ? this.secondsLeft : this.state.duration;

			this.state.endsAt = Date.now() + left * 1000;
			this.state.remaining = null;
			this.startTicking();
		}

		this.save();
		this.draw();
	}

	reset() {
		this.state.endsAt = null;
		this.state.remaining = null;
		this.stopTicking();
		this.save();
		this.draw();
	}

	// Running, it changes the time left; paused partway, the time left; stopped, the timer's length
	adjust(seconds) {
		if (this.running) {
			this.state.endsAt = Math.max(Date.now() + 1000, this.state.endsAt + seconds * 1000);
		} else if (this.state.remaining !== null && this.state.remaining > 0) {
			this.state.remaining = Math.max(1, this.state.remaining + seconds);
		} else {
			this.state.duration = Math.max(STEP, this.state.duration + seconds);
			this.state.remaining = null;
		}

		this.save();
		this.draw();
	}

	startTicking() {
		this.stopTicking();
		this.releaseWakeLock = requestWakeLock();
		this.interval = setInterval(() => this.draw(), 200);
	}

	stopTicking() {
		clearInterval(this.interval);
		this.releaseWakeLock?.();
		this.releaseWakeLock = null;
	}

	save() {
		const { storage, spec, title } = this.options;

		storage.write({ ...this.state, spec: specSignature(spec), title: spec.label ? `${title}, ${spec.label}` : title });
		armAlarm(storage.key);
	}

	draw() {
		const done = !this.running && this.state.remaining === 0;

		this.face.elem.textContent = formatClock(this.secondsLeft);
		this.face.toggleClass('done', done);

		this.startButton.setOptions(
			this.running ? { icon: 'pause', textContent: 'Pause' } : { icon: 'play', textContent: done ? 'Again' : 'Start' },
		);
	}
}
