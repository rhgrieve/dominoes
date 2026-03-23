<script lang="ts">
  let { deadline, turnTimer }: {
    deadline: number;
    turnTimer: number;
  } = $props();

  let progress = $state(1);
  let intervalId: number;

  $effect(() => {
    if (deadline <= 0 || turnTimer <= 0) {
      progress = 1;
      return;
    }

    const update = () => {
      const remaining = Math.max(0, deadline - Date.now());
      progress = remaining / (turnTimer * 1000);
      if (remaining <= 0) clearInterval(intervalId);
    };

    update();
    intervalId = setInterval(update, 100) as unknown as number;
    return () => clearInterval(intervalId);
  });
</script>

{#if deadline > 0 && turnTimer > 0}
  <div class="timer-bar">
    <div
      class="timer-fill"
      class:urgent={progress < 0.2}
      style="width: {progress * 100}%"
    ></div>
  </div>
{/if}

<style>
  .timer-bar {
    height: 4px;
    background: rgba(255,255,255,0.1);
    margin: 0 20px;
    border-radius: 2px;
    overflow: hidden;
  }

  .timer-fill {
    height: 100%;
    background: #d4a843;
    transition: width 0.1s linear;
    border-radius: 2px;
  }

  .timer-fill.urgent {
    background: #e57373;
  }
</style>
