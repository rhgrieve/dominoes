<script lang="ts">
  import type { GameVariant, GameMode } from '@domino/engine';

  let { onCreate, onBack }: {
    onCreate: (config: {
      variant: string; mode: string; targetScore: number;
      turnTimer: number; maxPlayers: number; hostName: string;
    }) => void;
    onBack: () => void;
  } = $props();

  let variant = $state<GameVariant>('block');
  let playerCount = $state(2);
  let mode = $state<GameMode>('single');
  let targetScore = $state(100);
  let turnTimer = $state(30);
  let hostName = $state('');

  function handleCreate() {
    if (!hostName.trim()) hostName = 'Player';
    onCreate({
      variant,
      mode,
      targetScore: mode === 'multi' ? targetScore : 0,
      turnTimer,
      maxPlayers: playerCount,
      hostName: hostName.trim(),
    });
  }
</script>

<div class="create-game">
  <button class="back-btn" onclick={onBack}>&larr; Back</button>
  <h2>Create Game</h2>

  <div class="section">
    <label class="label">Your Name</label>
    <input class="name-input" bind:value={hostName} placeholder="Enter your name" />
  </div>

  <div class="section">
    <label class="label">Variant</label>
    <div class="toggle-row">
      <button class="toggle-btn" class:active={variant === 'block'} onclick={() => variant = 'block'}>Block</button>
      <button class="toggle-btn" class:active={variant === 'draw'} onclick={() => variant = 'draw'}>Draw</button>
    </div>
  </div>

  <div class="section">
    <label class="label">Players</label>
    <div class="toggle-row">
      {#each [2, 3, 4] as count}
        <button class="toggle-btn" class:active={playerCount === count} onclick={() => playerCount = count}>{count}</button>
      {/each}
    </div>
  </div>

  <div class="section">
    <label class="label">Game Mode</label>
    <div class="toggle-row">
      <button class="toggle-btn" class:active={mode === 'single'} onclick={() => mode = 'single'}>Single Round</button>
      <button class="toggle-btn" class:active={mode === 'multi'} onclick={() => mode = 'multi'}>Multi-Round</button>
    </div>
    {#if mode === 'multi'}
      <div class="sub-row">
        <span>Target Score:</span>
        <input type="number" class="num-input" bind:value={targetScore} min="50" step="25" />
      </div>
    {/if}
  </div>

  <div class="section">
    <label class="label">Turn Timer</label>
    <div class="timer-row">
      <input type="range" min="0" max="120" step="15" bind:value={turnTimer} class="slider" />
      <span class="timer-label">{turnTimer === 0 ? 'Off' : `${turnTimer}s`}</span>
    </div>
  </div>

  <button class="create-btn" onclick={handleCreate}>Create Room</button>
</div>

<style>
  .create-game {
    max-width: 480px;
    margin: 0 auto;
    padding: 30px 20px;
    color: #e8dcc8;
  }

  .back-btn {
    background: none;
    border: none;
    color: #d4a843;
    font-family: Georgia, serif;
    font-size: 14px;
    cursor: pointer;
    padding: 0;
    margin-bottom: 16px;
  }

  h2 { color: #d4a843; font-size: 28px; margin-bottom: 24px; }

  .section { margin-bottom: 20px; }

  .label {
    display: block;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 1px;
    opacity: 0.6;
    margin-bottom: 8px;
  }

  .name-input, .num-input {
    padding: 10px 14px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: #e8dcc8;
    border-radius: 6px;
    font-family: Georgia, serif;
    font-size: 14px;
    width: 100%;
  }

  .num-input { width: 80px; }

  .toggle-row { display: flex; gap: 8px; }

  .toggle-btn {
    flex: 1;
    padding: 10px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: #e8dcc8;
    border-radius: 6px;
    cursor: pointer;
    font-family: Georgia, serif;
    font-size: 14px;
  }

  .toggle-btn.active {
    background: rgba(212,168,67,0.2);
    border-color: #d4a843;
    color: #d4a843;
  }

  .sub-row {
    display: flex; align-items: center; gap: 12px;
    margin-top: 10px; font-size: 14px;
  }

  .timer-row {
    display: flex; align-items: center; gap: 12px;
  }

  .slider {
    flex: 1;
    -webkit-appearance: none;
    height: 4px;
    background: rgba(255,255,255,0.15);
    border-radius: 2px;
  }

  .slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 16px; height: 16px;
    border-radius: 50%;
    background: #d4a843;
    cursor: pointer;
  }

  .timer-label { font-size: 14px; min-width: 40px; }

  .create-btn {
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

  .create-btn:hover { background: #e5bc5a; }
</style>
