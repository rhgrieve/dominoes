<script lang="ts">
	import { audioSettings, type AudioSettings } from '$lib/sounds';

	let { onClose }: { onClose: () => void } = $props();

	let settings = $state<AudioSettings>({ sfxEnabled: true, musicEnabled: true, sfxVolume: 0.8, musicVolume: 0.4 });

	// Sync from store on mount
	const unsub = audioSettings.subscribe((s) => {
		settings = { ...s };
	});

	function update(partial: Partial<AudioSettings>) {
		settings = { ...settings, ...partial };
		audioSettings.set(settings);
	}

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) onClose();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div class="backdrop" onclick={handleBackdropClick}>
	<div class="modal" role="dialog" aria-label="Sound Settings">
		<div class="header">
			<h2>Settings</h2>
			<button class="close-btn" onclick={onClose} aria-label="Close">&times;</button>
		</div>

		<div class="section">
			<div class="row">
				<span class="label">Sound Effects</span>
				<button
					class="toggle"
					class:on={settings.sfxEnabled}
					onclick={() => update({ sfxEnabled: !settings.sfxEnabled })}
					aria-label="Toggle sound effects"
				>
					{settings.sfxEnabled ? 'ON' : 'OFF'}
				</button>
			</div>
			{#if settings.sfxEnabled}
				<div class="slider-row">
					<input
						type="range"
						min="0"
						max="1"
						step="0.05"
						value={settings.sfxVolume}
						oninput={(e) => update({ sfxVolume: parseFloat(e.currentTarget.value) })}
						aria-label="SFX volume"
					/>
					<span class="volume-label">{Math.round(settings.sfxVolume * 100)}%</span>
				</div>
			{/if}
		</div>

		<div class="section">
			<div class="row">
				<span class="label">Music</span>
				<button
					class="toggle"
					class:on={settings.musicEnabled}
					onclick={() => update({ musicEnabled: !settings.musicEnabled })}
					aria-label="Toggle music"
				>
					{settings.musicEnabled ? 'ON' : 'OFF'}
				</button>
			</div>
			{#if settings.musicEnabled}
				<div class="slider-row">
					<input
						type="range"
						min="0"
						max="1"
						step="0.05"
						value={settings.musicVolume}
						oninput={(e) => update({ musicVolume: parseFloat(e.currentTarget.value) })}
						aria-label="Music volume"
					/>
					<span class="volume-label">{Math.round(settings.musicVolume * 100)}%</span>
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.6);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 200;
	}

	.modal {
		background: #1a3a1a;
		border: 1px solid rgba(212, 168, 67, 0.3);
		border-radius: 12px;
		padding: 24px;
		min-width: 300px;
		max-width: 380px;
		color: #e8dcc8;
	}

	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 24px;
	}

	h2 {
		margin: 0;
		font-size: 20px;
		color: #d4a843;
	}

	.close-btn {
		background: none;
		border: none;
		color: #e8dcc8;
		font-size: 24px;
		cursor: pointer;
		padding: 0 4px;
		opacity: 0.6;
	}

	.close-btn:hover {
		opacity: 1;
	}

	.section {
		margin-bottom: 20px;
	}

	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 8px;
	}

	.label {
		font-size: 15px;
	}

	.toggle {
		padding: 5px 16px;
		border-radius: 4px;
		border: 1px solid rgba(255, 255, 255, 0.15);
		background: rgba(255, 255, 255, 0.05);
		color: #e8dcc8;
		font-family: Georgia, serif;
		font-size: 13px;
		cursor: pointer;
		min-width: 50px;
		transition: all 0.15s ease;
	}

	.toggle.on {
		background: rgba(212, 168, 67, 0.2);
		border-color: #d4a843;
		color: #d4a843;
	}

	.slider-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 4px 0;
	}

	input[type='range'] {
		flex: 1;
		-webkit-appearance: none;
		appearance: none;
		height: 4px;
		background: rgba(255, 255, 255, 0.15);
		border-radius: 2px;
		outline: none;
	}

	input[type='range']::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: #d4a843;
		cursor: pointer;
	}

	input[type='range']::-moz-range-thumb {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: #d4a843;
		cursor: pointer;
		border: none;
	}

	.volume-label {
		font-size: 13px;
		opacity: 0.6;
		min-width: 36px;
		text-align: right;
	}
</style>
