<script lang="ts">
	import type { GameConfig, PlayerType, AIDifficulty, GameMode, GameVariant } from '@domino/engine';

	let {
		onStart,
		onBack
	}: {
		onStart: (config: GameConfig) => void;
		onBack?: () => void;
	} = $props();

	let variant = $state<GameVariant>('block');
	let playerCount = $state(2);
	let mode = $state<GameMode>('single');
	let targetScore = $state(100);

	interface PlayerConfig {
		name: string;
		type: PlayerType;
		difficulty: AIDifficulty;
	}

	let playerConfigs = $state<PlayerConfig[]>([
		{ name: 'You', type: 'human', difficulty: 'easy' },
		{ name: 'Bot 1', type: 'ai', difficulty: 'easy' },
		{ name: 'Bot 2', type: 'ai', difficulty: 'medium' },
		{ name: 'Bot 3', type: 'ai', difficulty: 'hard' }
	]);

	const activePlayers = $derived(playerConfigs.slice(0, playerCount));

	function startGame() {
		const config: GameConfig = {
			players: activePlayers.map((p) => ({
				name: p.name,
				type: p.type,
				difficulty: p.type === 'ai' ? p.difficulty : null
			})),
			variant,
			mode,
			targetScore: mode === 'multi' ? targetScore : 0
		};
		onStart(config);
	}
</script>

<div class="menu">
	{#if onBack}
		<button class="back-btn" onclick={onBack}>&larr; Back</button>
	{/if}
	<h1>Dominoes</h1>
	<p class="subtitle">{variant === 'block' ? 'Block' : 'Draw'} Dominoes</p>

	<div class="section">
		<label class="label">Variant</label>
		<div class="mode-toggle">
			<button
				class="mode-btn"
				class:active={variant === 'block'}
				onclick={() => (variant = 'block')}
			>
				Block
			</button>
			<button
				class="mode-btn"
				class:active={variant === 'draw'}
				onclick={() => (variant = 'draw')}
			>
				Draw
			</button>
		</div>
		<p class="variant-desc">
			{#if variant === 'block'}
				Can't play? Pass your turn.
			{:else}
				Can't play? Draw from the boneyard until you can.
			{/if}
		</p>
	</div>

	<div class="section">
		<label class="label">Players</label>
		<div class="player-count">
			{#each [2, 3, 4] as count}
				<button
					class="count-btn"
					class:active={playerCount === count}
					onclick={() => (playerCount = count)}
				>
					{count}
				</button>
			{/each}
		</div>
	</div>

	<div class="section">
		<label class="label">Player Setup</label>
		{#each activePlayers as player, i}
			<div class="player-row">
				<input
					class="name-input"
					bind:value={playerConfigs[i].name}
					placeholder="Player {i + 1}"
				/>
				<select class="type-select" bind:value={playerConfigs[i].type} onchange={(e) => {
					const newType = e.currentTarget.value;
					const defaultHumanNames = ['You', 'Player 2', 'Player 3', 'Player 4'];
					const defaultBotNames = ['Bot 1', 'Bot 2', 'Bot 3', 'Bot 4'];
					const currentName = playerConfigs[i].name;
					const isDefaultName = defaultHumanNames.includes(currentName) || defaultBotNames.includes(currentName);
					if (isDefaultName) {
						playerConfigs[i].name = newType === 'ai' ? defaultBotNames[i] : defaultHumanNames[i];
					}
				}}>
					<option value="human">Human</option>
					<option value="ai">AI</option>
				</select>
				{#if playerConfigs[i].type === 'ai'}
					<select class="diff-select" bind:value={playerConfigs[i].difficulty}>
						<option value="easy">Easy</option>
						<option value="medium">Medium</option>
						<option value="hard">Hard</option>
					</select>
				{/if}
			</div>
		{/each}
	</div>

	<div class="section">
		<label class="label">Game Mode</label>
		<div class="mode-toggle">
			<button
				class="mode-btn"
				class:active={mode === 'single'}
				onclick={() => (mode = 'single')}
			>
				Single Round
			</button>
			<button
				class="mode-btn"
				class:active={mode === 'multi'}
				onclick={() => (mode = 'multi')}
			>
				Multi-Round
			</button>
		</div>
		{#if mode === 'multi'}
			<div class="target-row">
				<label>Target Score:</label>
				<input type="number" class="target-input" bind:value={targetScore} min="50" step="25" />
			</div>
		{/if}
	</div>

	<button class="start-btn" onclick={startGame}>Start Game</button>
</div>

<style>
	.menu {
		max-width: 480px;
		margin: 0 auto;
		padding: 40px 20px;
		color: #e8dcc8;
		text-align: center;
	}

	.back-btn {
		display: block;
		background: none;
		border: none;
		color: #d4a843;
		font-family: Georgia, serif;
		font-size: 14px;
		cursor: pointer;
		padding: 0;
		margin-bottom: 16px;
		text-align: left;
	}

	h1 {
		font-size: 48px;
		color: #d4a843;
		margin-bottom: 4px;
	}

	.subtitle {
		font-size: 16px;
		opacity: 0.6;
		margin-bottom: 40px;
	}

	.variant-desc {
		font-size: 13px;
		opacity: 0.5;
		margin-top: 8px;
		font-style: italic;
	}

	.section {
		margin-bottom: 28px;
		text-align: left;
	}

	.label {
		display: block;
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 1px;
		opacity: 0.6;
		margin-bottom: 8px;
	}

	.player-count,
	.mode-toggle {
		display: flex;
		gap: 8px;
	}

	.count-btn,
	.mode-btn {
		flex: 1;
		padding: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		cursor: pointer;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.count-btn.active,
	.mode-btn.active {
		background: rgba(212, 168, 67, 0.2);
		border-color: #d4a843;
		color: #d4a843;
	}

	.player-row {
		display: flex;
		gap: 8px;
		margin-bottom: 8px;
	}

	.name-input {
		flex: 1;
		padding: 8px 12px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.type-select,
	.diff-select {
		padding: 8px 12px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.target-row {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: 12px;
		font-size: 14px;
	}

	.target-input {
		width: 80px;
		padding: 8px 12px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.start-btn {
		width: 100%;
		padding: 16px;
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		border-radius: 8px;
		font-size: 18px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
		margin-top: 12px;
	}

	.start-btn:hover {
		background: #e5bc5a;
	}
</style>
