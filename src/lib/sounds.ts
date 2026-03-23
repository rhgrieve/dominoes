const SAMPLE_COUNT = 5;
let buffers: AudioBuffer[] = [];
let ctx: AudioContext | null = null;
let recent: number[] = [];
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
	} catch (e) {
		console.warn('[sounds] Failed to load:', e);
	}
}

export function playPlaceSound() {
	if (!ctx || !loaded || buffers.length === 0) return;

	if (ctx.state === 'suspended') {
		ctx.resume();
	}

	let index: number;
	do {
		index = Math.floor(Math.random() * SAMPLE_COUNT);
	} while (recent.includes(index));
	recent.push(index);
	if (recent.length > 2) recent.shift();

	const source = ctx.createBufferSource();
	source.buffer = buffers[index];
	source.connect(ctx.destination);
	source.start(0);
}
