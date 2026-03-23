const SAMPLE_COUNT = 5;
let buffers: AudioBuffer[] = [];
let ctx: AudioContext | null = null;
let lastIndex = -1;
let loaded = false;

export async function initSounds(): Promise<void> {
	if (typeof window === 'undefined') return;
	if (loaded || ctx) return;

	try {
		ctx = new AudioContext();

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

		buffers = await Promise.all(promises);
		loaded = true;
		console.log(`[sounds] Loaded ${buffers.length} samples`);
	} catch (e) {
		console.error('[sounds] Failed to load:', e);
	}
}

export function playPlaceSound() {
	if (!ctx || !loaded || buffers.length === 0) {
		console.warn('[sounds] Not ready:', { ctx: !!ctx, loaded, buffers: buffers.length });
		return;
	}

	if (ctx.state === 'suspended') {
		ctx.resume();
	}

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
