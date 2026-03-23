<script lang="ts">
  let { onJoin, onBack }: {
    onJoin: (code: string, name: string) => void;
    onBack: () => void;
  } = $props();

  let code = $state('');
  let name = $state('');
  let error = $state('');

  function handleJoin() {
    if (!code.trim() || code.trim().length !== 6) {
      error = 'Enter a 6-character room code';
      return;
    }
    if (!name.trim()) name = 'Player';
    error = '';
    onJoin(code.trim().toUpperCase(), name.trim());
  }
</script>

<div class="join-game">
  <button class="back-btn" onclick={onBack}>&larr; Back</button>
  <h2>Join Game</h2>

  <div class="section">
    <label class="label">Your Name</label>
    <input class="input" bind:value={name} placeholder="Enter your name" />
  </div>

  <div class="section">
    <label class="label">Room Code</label>
    <input
      class="code-input"
      bind:value={code}
      placeholder="ABCDEF"
      maxlength="6"
      oninput={() => code = code.toUpperCase()}
    />
  </div>

  {#if error}
    <p class="error">{error}</p>
  {/if}

  <button class="join-btn" onclick={handleJoin}>Join Room</button>
</div>

<style>
  .join-game {
    max-width: 480px;
    margin: 0 auto;
    padding: 30px 20px;
    color: #e8dcc8;
  }

  .back-btn {
    background: none; border: none;
    color: #d4a843; font-family: Georgia, serif;
    font-size: 14px; cursor: pointer; padding: 0; margin-bottom: 16px;
  }

  h2 { color: #d4a843; font-size: 28px; margin-bottom: 24px; }
  .section { margin-bottom: 20px; }

  .label {
    display: block; font-size: 12px;
    text-transform: uppercase; letter-spacing: 1px;
    opacity: 0.6; margin-bottom: 8px;
  }

  .input {
    width: 100%; padding: 10px 14px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: #e8dcc8; border-radius: 6px;
    font-family: Georgia, serif; font-size: 14px;
  }

  .code-input {
    width: 100%; padding: 16px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: #d4a843; border-radius: 8px;
    font-family: Georgia, serif; font-size: 28px;
    text-align: center; letter-spacing: 8px;
    text-transform: uppercase;
  }

  .error { color: #e57373; font-size: 13px; margin-bottom: 12px; }

  .join-btn {
    width: 100%; padding: 16px;
    background: #d4a843; color: #1a3a1a;
    border: none; border-radius: 8px;
    font-size: 18px; font-family: Georgia, serif;
    font-weight: bold; cursor: pointer;
  }

  .join-btn:hover { background: #e5bc5a; }
</style>
