import { writable, get } from 'svelte/store';

// --- Settings (persisted to localStorage) ---

export interface AudioSettings {
	sfxEnabled: boolean;
	musicEnabled: boolean;
	sfxVolume: number; // 0-1
	musicVolume: number; // 0-1
}

const STORAGE_KEY = 'domino-audio-settings';

function loadSettings(): AudioSettings {
	if (typeof window === 'undefined') {
		return { sfxEnabled: true, musicEnabled: true, sfxVolume: 0.8, musicVolume: 0.4 };
	}
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) return JSON.parse(raw);
	} catch {}
	return { sfxEnabled: true, musicEnabled: true, sfxVolume: 0.8, musicVolume: 0.4 };
}

function saveSettings(s: AudioSettings) {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
	} catch {}
}

export const audioSettings = writable<AudioSettings>(loadSettings());
audioSettings.subscribe((s) => saveSettings(s));

// --- Audio engine ---

const SAMPLE_COUNT = 5;
let sfxBuffers: AudioBuffer[] = [];
let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicElement: HTMLAudioElement | null = null;
let musicSource: MediaElementAudioSourceNode | null = null;
let recent: number[] = [];
let loaded = false;

export async function initSounds(): Promise<void> {
	if (typeof window === 'undefined') return;
	if (loaded) return;

	try {
		ctx = new AudioContext();

		// Create gain nodes
		sfxGain = ctx.createGain();
		sfxGain.connect(ctx.destination);

		musicGain = ctx.createGain();
		musicGain.connect(ctx.destination);

		// Apply initial settings
		const settings = get(audioSettings);
		applyVolumes(settings);

		// Load SFX buffers
		const promises = [];
		for (let i = 1; i <= SAMPLE_COUNT; i++) {
			promises.push(
				fetch(`/sounds/place${i}.mp3`)
					.then((r) => {
						if (!r.ok) throw new Error(`Failed to fetch place${i}.mp3: ${r.status}`);
						return r.arrayBuffer();
					})
					.then((buf) => ctx!.decodeAudioData(buf))
			);
		}
		sfxBuffers = await Promise.all(promises);

		// Set up music element
		musicElement = new Audio('/sounds/music-loop.mp3');
		musicElement.loop = true;
		musicElement.preload = 'auto';
		musicSource = ctx.createMediaElementSource(musicElement);
		musicSource.connect(musicGain);

		loaded = true;

		// React to settings changes
		audioSettings.subscribe(applyVolumes);
	} catch (e) {
		console.warn('[sounds] Failed to load:', e);
	}
}

function applyVolumes(settings: AudioSettings) {
	if (sfxGain) {
		sfxGain.gain.value = settings.sfxEnabled ? settings.sfxVolume : 0;
	}
	if (musicGain) {
		musicGain.gain.value = settings.musicEnabled ? settings.musicVolume : 0;
	}
}

export function startMusic() {
	if (!ctx || !musicElement || !loaded) return;
	if (ctx.state === 'suspended') ctx.resume();

	const settings = get(audioSettings);
	if (!settings.musicEnabled) return;

	musicElement.play().catch(() => {});
}

export function stopMusic() {
	if (!musicElement) return;
	musicElement.pause();
	musicElement.currentTime = 0;
}

export function playPlaceSound() {
	if (!ctx || !loaded || sfxBuffers.length === 0) return;

	const settings = get(audioSettings);
	if (!settings.sfxEnabled) return;

	if (ctx.state === 'suspended') ctx.resume();

	let index: number;
	do {
		index = Math.floor(Math.random() * SAMPLE_COUNT);
	} while (recent.includes(index));
	recent.push(index);
	if (recent.length > 2) recent.shift();

	const source = ctx.createBufferSource();
	source.buffer = sfxBuffers[index];
	source.connect(sfxGain!);
	source.start(0);
}
