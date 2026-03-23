const SAMPLE_COUNT = 5;
const samples: HTMLAudioElement[] = [];
let lastIndex = -1;

function ensureLoaded() {
	if (samples.length > 0) return;
	for (let i = 1; i <= SAMPLE_COUNT; i++) {
		const audio = new Audio(`/sounds/place${i}.mp3`);
		audio.preload = 'auto';
		samples.push(audio);
	}
}

export function playPlaceSound() {
	ensureLoaded();

	// Pick a random index, never the same as last
	let index: number;
	do {
		index = Math.floor(Math.random() * SAMPLE_COUNT);
	} while (index === lastIndex && SAMPLE_COUNT > 1);
	lastIndex = index;

	const audio = samples[index];
	audio.currentTime = 0;
	audio.play().catch(() => {
		// Ignore autoplay restrictions — sound is a nice-to-have
	});
}
