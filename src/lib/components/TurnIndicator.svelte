<script lang="ts">
	let {
		playerName,
		isHuman,
		canPlay,
		onPass
	}: {
		playerName: string;
		isHuman: boolean;
		canPlay: boolean;
		onPass: () => void;
	} = $props();
</script>

<div class="indicator">
	{#if isHuman}
		{#if canPlay}
			<span>{playerName} — select a tile to play</span>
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
</style>
