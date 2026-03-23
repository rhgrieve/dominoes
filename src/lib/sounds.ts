const SAMPLE_COUNT = 5;
let buffers: AudioBuffer[] = [];
let ctx: AudioContext | null = null;
let lastIndex = -1;
let loading = false;

async function ensureLoaded() {
	if (typeof window === 'undefined') return;
	if (buffers.length > 0 || loading) return;
	loading = true;

	ctx = new AudioContext();

	const promises = [];
	for (let i = 1; i <= SAMPLE_COUNT; i++) {
		promises.push(
			fetch(`/sounds/place${i}.mp3`)
				.then((r) => r.arrayBuffer())
				.then((buf) => ctx!.decodeAudioData(buf))
		);
	}

	buffers = await Promise.all(promises);
}

export function playPlaceSound() {
	if (typeof window === 'undefined') return;

	// Kick off loading on first call (non-blocking)
	if (buffers.length === 0) {
		ensureLoaded();
		return;
	}

	if (!ctx) return;

	// Resume context if suspended (browser autoplay policy)
	if (ctx.state === 'suspended') {
		ctx.resume();
	}

	// Pick a random index, never the same as last
	let index: number;
	do {
		index = Math.floor(Math.random() * SAMPLE_COUNT);
	} while (index === lastIndex && SAMPLE_COUNT > 1);
	lastIndex = index;

	const source = ctx.createBufferSource();
	source.buffer = buffers[index];
	source.connect(ctx.destination);
	source.start(0);
}

// Pre-load sounds on first user interaction
export function initSounds() {
	if (typeof window === 'undefined') return;
	ensureLoaded();
}
