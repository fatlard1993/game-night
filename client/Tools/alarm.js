import { Notify, readStorage, vibrate, writeStorage } from '@vanilla-bean/components';

// A running timer goes off wherever the app is, not only while its tool is on screen: the alarm belongs to the app,
// the Timer only shows it. Its state lives in the timer's storage, so a reload finds and re-arms it.

const pending = new Map();
let audio = null;

// Browsers start sound only after a press on the page; any press will do, so the first tap after a reload arms it
const unlockAudio = () => {
	audio ??= window.AudioContext ? new AudioContext() : null;
	if (audio?.state === 'suspended') audio.resume();
};

document.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('keydown', unlockAudio, true);

const beep = () => {
	if (!audio || audio.state !== 'running') return;

	for (let index = 0; index < 3; index++) {
		const tone = audio.createOscillator();
		const volume = audio.createGain();
		const start = audio.currentTime + index * 0.3;

		tone.frequency.value = 880;
		volume.gain.setValueAtTime(0.25, start);
		volume.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
		tone.connect(volume).connect(audio.destination);
		tone.start(start);
		tone.stop(start + 0.25);
	}
};

const ring = storageKey => {
	pending.delete(storageKey);

	const state = readStorage(storageKey);

	if (!state?.endsAt) return;

	writeStorage(storageKey, { ...state, endsAt: null, remaining: 0 });
	beep();
	// Refused, with a console error, before the page has had a press
	if (navigator.userActivation?.hasBeenActive ?? true) vibrate([200, 100, 200, 100, 200]);
	new Notify({ intent: 'info', content: `Time's up: ${state.title || 'Timer'}`, anchor: false, timeout: 0 });
	window.dispatchEvent(new CustomEvent('timer-done', { detail: storageKey }));
};

/**
 * Arms the alarm for a timer whose state (with `endsAt` and `title`) is kept under storageKey, or disarms it when the
 * state has no `endsAt`
 * @param storageKey where the timer's state is kept
 */
export const armAlarm = storageKey => {
	clearTimeout(pending.get(storageKey));
	pending.delete(storageKey);

	const endsAt = readStorage(storageKey)?.endsAt;

	if (!Number.isFinite(endsAt)) return;

	pending.set(
		storageKey,
		setTimeout(() => ring(storageKey), Math.max(0, endsAt - Date.now())),
	);
};

/** Re-arms every timer left running when the page was last open */
export const armSavedAlarms = () => {
	try {
		for (let index = 0; index < localStorage.length; index++) {
			const key = localStorage.key(index);

			if (/^gameNight\.tools\..+\.timer(\.\d+)?$/.test(key)) armAlarm(key);
		}
	} catch {
		// Storage refused: there's nothing saved to re-arm
	}
};
