<script lang="ts">
  import { connectionState } from '$lib/multiplayer/connection';

  const colors: Record<string, string> = {
    connected: '#81c784',
    connecting: '#ffd54f',
    disconnected: '#e57373',
    error: '#e57373',
  };
</script>

{#if $connectionState !== 'disconnected'}
  <div
    class="status-dot"
    style="background: {colors[$connectionState] || '#e57373'}"
    title="Connection: {$connectionState}"
  ></div>
{/if}

<style>
  .status-dot {
    position: absolute;
    top: 14px;
    left: 14px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    z-index: 10;
  }
</style>
