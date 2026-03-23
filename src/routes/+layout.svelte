<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:global(body) {
		margin: 0;
		padding: 0;
		background: #1a5c2a;
		background-image: radial-gradient(ellipse at center, #1f6b32 0%, #14481f 100%);
		font-family: Georgia, 'Times New Roman', serif;
		min-height: 100vh;
		overflow: hidden;
	}

	:global(*) {
		box-sizing: border-box;
	}
</style>
