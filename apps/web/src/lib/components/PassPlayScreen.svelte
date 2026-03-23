<script lang="ts">
	let {
		playerName,
		onReady
	}: {
		playerName: string;
		onReady: () => void;
	} = $props();
</script>

<div class="overlay">
	<div class="content">
		<h2>{playerName}'s Turn</h2>
		<p>Pass the device to {playerName}</p>
		<button class="ready-btn" onclick={onReady}>Ready</button>
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(10, 30, 10, 0.95);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.content {
		text-align: center;
		color: #e8dcc8;
	}

	h2 {
		font-size: 32px;
		color: #d4a843;
		margin-bottom: 12px;
	}

	p {
		font-size: 16px;
		opacity: 0.7;
		margin-bottom: 32px;
	}

	.ready-btn {
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		padding: 16px 48px;
		border-radius: 8px;
		font-size: 20px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
	}

	.ready-btn:hover {
		background: #e5bc5a;
	}
</style>
