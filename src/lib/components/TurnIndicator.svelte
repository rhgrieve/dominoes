<script lang="ts">
	let {
		playerName,
		isHuman,
		canPlay,
		canDraw = false,
		showHintButton = false,
		hintActive = false,
		onPass,
		onDraw,
		onHint
	}: {
		playerName: string;
		isHuman: boolean;
		canPlay: boolean;
		canDraw?: boolean;
		showHintButton?: boolean;
		hintActive?: boolean;
		onPass: () => void;
		onDraw?: () => void;
		onHint?: () => void;
	} = $props();
</script>

<div class="indicator">
	{#if isHuman}
		{#if canPlay}
			<span>{playerName} — {hintActive ? 'suggested move highlighted' : 'select a tile to play'}</span>
			{#if showHintButton}
				<button class="hint-btn" class:active={hintActive} onclick={onHint}>Hint</button>
			{/if}
		{:else if canDraw}
			<span>{playerName} — no valid moves</span>
			<button class="pass-btn" onclick={onDraw}>Draw from boneyard</button>
		{:else}
			<span>{playerName} — no valid moves</span>
			<button class="pass-btn" onclick={onPass}>Pass</button>
		{/if}
	{:else}
		<span>{playerName} is thinking...</span>
	{/if}
</div>

<style>
	.indicator {
		text-align: center;
		padding: 8px 16px;
		color: #d4a843;
		font-size: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
	}

	.pass-btn {
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		padding: 6px 20px;
		border-radius: 4px;
		cursor: pointer;
		font-size: 14px;
		font-family: Georgia, serif;
		font-weight: bold;
	}

	.pass-btn:hover {
		background: #e5bc5a;
	}

	.hint-btn {
		background: rgba(255, 255, 255, 0.08);
		color: #d4a843;
		border: 1px solid rgba(212, 168, 67, 0.4);
		padding: 5px 16px;
		border-radius: 4px;
		cursor: pointer;
		font-size: 13px;
		font-family: Georgia, serif;
		transition: all 0.15s ease;
	}

	.hint-btn:hover {
		background: rgba(212, 168, 67, 0.15);
	}

	.hint-btn.active {
		background: rgba(212, 168, 67, 0.2);
		border-color: #d4a843;
	}
</style>
