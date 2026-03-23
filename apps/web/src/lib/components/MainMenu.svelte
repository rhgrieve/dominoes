<script lang="ts">
  let { onLocal, onMultiplayer }: {
    onLocal: () => void;
    onMultiplayer: () => void;
  } = $props();
</script>

<div class="main-menu">
  <h1>Dominoes</h1>
  <p class="subtitle">Block & Draw Dominoes</p>

  <div class="menu-buttons">
    <button class="menu-btn local" onclick={onLocal}>Local Game</button>
    <button class="menu-btn multi" onclick={onMultiplayer}>Multiplayer</button>
  </div>
</div>

<style>
  .main-menu {
    max-width: 480px;
    margin: 0 auto;
    padding: 60px 20px;
    color: #e8dcc8;
    text-align: center;
  }

  h1 {
    font-size: 56px;
    color: #d4a843;
    margin-bottom: 4px;
  }

  .subtitle {
    font-size: 16px;
    opacity: 0.6;
    margin-bottom: 60px;
  }

  .menu-buttons {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .menu-btn {
    padding: 18px;
    border-radius: 10px;
    font-size: 18px;
    font-family: Georgia, serif;
    font-weight: bold;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .menu-btn.local {
    background: #d4a843;
    color: #1a3a1a;
    border: none;
  }

  .menu-btn.local:hover {
    background: #e5bc5a;
  }

  .menu-btn.multi {
    background: rgba(255, 255, 255, 0.05);
    border: 2px solid #d4a843;
    color: #d4a843;
  }

  .menu-btn.multi:hover {
    background: rgba(212, 168, 67, 0.15);
  }
</style>
