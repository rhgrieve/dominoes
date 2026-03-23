<script lang="ts">
  interface RoomPlayer {
    id: bigint;
    seat: number;
    identity: string | null;
    name: string;
    isAI: boolean;
    aiDifficulty: string | null;
    connected: boolean;
    score: number;
  }

  let {
    roomCode,
    variant,
    mode,
    turnTimer,
    maxPlayers,
    players,
    isHost,
    myIdentity,
    onAddAI,
    onRemovePlayer,
    onStartGame,
    onLeave,
  }: {
    roomCode: string;
    variant: string;
    mode: string;
    turnTimer: number;
    maxPlayers: number;
    players: RoomPlayer[];
    isHost: boolean;
    myIdentity: string | null;
    onAddAI: (name: string, difficulty: string) => void;
    onRemovePlayer: (seat: number) => void;
    onStartGame: () => void;
    onLeave: () => void;
  } = $props();

  let aiDifficulty = $state('easy');

  function handleCopyCode() {
    navigator.clipboard.writeText(roomCode);
  }
</script>

<div class="lobby">
  <div class="header">
    <button class="back-btn" onclick={onLeave}>&larr; Leave</button>
    <div class="room-code-section">
      <span class="label">Room Code</span>
      <button class="room-code" onclick={handleCopyCode} title="Click to copy">
        {roomCode}
      </button>
      <span class="copy-hint">Click to copy</span>
    </div>
  </div>

  <div class="info-row">
    <span>{variant === 'block' ? 'Block' : 'Draw'} Dominoes</span>
    <span>{mode === 'single' ? 'Single Round' : 'Multi-Round'}</span>
    {#if turnTimer > 0}
      <span>{turnTimer}s timer</span>
    {/if}
  </div>

  <div class="players-section">
    <h3>Players ({players.length}/{maxPlayers})</h3>
    {#each Array(maxPlayers) as _, i}
      {@const player = players.find(p => p.seat === i)}
      <div class="player-row">
        <span class="seat">Seat {i + 1}</span>
        {#if player}
          <span class="player-name">
            {player.name}
            {#if player.isAI}
              <span class="badge ai">{player.aiDifficulty}</span>
            {:else}
              <span class="badge human">Human</span>
            {/if}
            {#if player.identity && players[0]?.identity === player.identity}
              <span class="badge host">Host</span>
            {/if}
            {#if !player.isAI && !player.connected}
              <span class="badge offline">Offline</span>
            {/if}
          </span>
          {#if isHost && player.identity !== myIdentity}
            <button class="remove-btn" onclick={() => onRemovePlayer(player.seat)}>Remove</button>
          {/if}
        {:else}
          <span class="empty-seat">Empty</span>
        {/if}
      </div>
    {/each}
  </div>

  {#if isHost}
    <div class="host-controls">
      {#if players.length < maxPlayers}
        <div class="add-ai-row">
          <select class="diff-select" bind:value={aiDifficulty}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <button class="action-btn" onclick={() => onAddAI(`Bot ${players.length + 1}`, aiDifficulty)}>
            + Add AI
          </button>
        </div>
      {/if}
      <button class="start-btn" onclick={onStartGame} disabled={players.length < 2}>
        Start Game
      </button>
    </div>
  {:else}
    <p class="waiting">Waiting for host to start...</p>
  {/if}
</div>

<style>
  .lobby { max-width: 480px; margin: 0 auto; padding: 30px 20px; color: #e8dcc8; }

  .header { margin-bottom: 24px; }

  .back-btn {
    background: none; border: none;
    color: #d4a843; font-family: Georgia, serif;
    font-size: 14px; cursor: pointer; padding: 0; margin-bottom: 16px;
  }

  .room-code-section { text-align: center; }

  .label { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.6; margin-bottom: 8px; }

  .room-code {
    display: block; margin: 0 auto;
    font-size: 36px; letter-spacing: 8px; color: #d4a843;
    background: rgba(0,0,0,0.3); border: 2px solid rgba(212,168,67,0.3);
    border-radius: 12px; padding: 12px 24px; cursor: pointer;
    font-family: Georgia, serif;
  }

  .room-code:hover { border-color: #d4a843; }

  .copy-hint { font-size: 11px; opacity: 0.4; margin-top: 4px; display: block; }

  .info-row {
    display: flex; justify-content: center; gap: 16px;
    font-size: 13px; opacity: 0.6; margin-bottom: 24px;
  }

  .players-section { margin-bottom: 24px; }
  h3 { font-size: 14px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.6; margin-bottom: 12px; }

  .player-row {
    display: flex; align-items: center; gap: 12px;
    padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.08);
  }

  .seat { font-size: 12px; opacity: 0.4; min-width: 50px; }
  .player-name { flex: 1; }
  .empty-seat { flex: 1; opacity: 0.3; font-style: italic; }

  .badge {
    font-size: 10px; padding: 2px 8px; border-radius: 10px;
    text-transform: uppercase; letter-spacing: 0.5px; margin-left: 8px;
  }
  .badge.ai { background: rgba(100,180,255,0.2); color: #64b5f6; }
  .badge.human { background: rgba(129,199,132,0.2); color: #81c784; }
  .badge.host { background: rgba(212,168,67,0.2); color: #d4a843; }
  .badge.offline { background: rgba(229,115,115,0.2); color: #e57373; }

  .remove-btn {
    font-size: 12px; padding: 4px 10px;
    background: rgba(229,115,115,0.1); border: 1px solid rgba(229,115,115,0.3);
    color: #e57373; border-radius: 4px; cursor: pointer;
    font-family: Georgia, serif;
  }

  .add-ai-row { display: flex; gap: 8px; margin-bottom: 12px; }

  .diff-select {
    padding: 8px 12px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: #e8dcc8; border-radius: 6px;
    font-family: Georgia, serif; font-size: 14px;
  }

  .action-btn {
    flex: 1; padding: 8px 16px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: #e8dcc8; border-radius: 6px;
    cursor: pointer; font-family: Georgia, serif;
  }

  .start-btn {
    width: 100%; padding: 16px;
    background: #d4a843; color: #1a3a1a;
    border: none; border-radius: 8px;
    font-size: 18px; font-family: Georgia, serif;
    font-weight: bold; cursor: pointer;
  }
  .start-btn:hover { background: #e5bc5a; }
  .start-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .waiting { text-align: center; opacity: 0.5; font-style: italic; }
</style>
